#!/usr/bin/env node
/**
 * @file verify-branch-version.mjs
 * @description 跨平台分支與版本號防呆攔截腳本 (Cross-Platform Branch & SemVer Guard)。
 *
 * 【防護規則】：
 * - 規則 A (preview 分支)：`typescript/package.json` 版本號必須包含 `-beta.`（例如 `1.0.0-beta.0`）；若同名 Tag 已存在則印出提醒。
 * - 規則 B (main 分支)：版本號嚴禁包含 `-beta` 等預覽後綴，不可倒退小於最新 SDK SemVer Git Tag；若本次異動涵蓋 `typescript/`，則必須嚴格大於 (`>`) 最新 SDK Tag（非 `typescript/` 異動允許維持既有正式版）。
 *
 * 【Tag 命名空間】：
 * - 採用 Monorepo Scoped Tag 格式：`@ai-avatar-bot/sdk@<version>`（同時向下相容早期 `v<version>`），並自動忽略其他套件 Tag。
 *
 * 【支援環境】：
 * - 本地 Husky `pre-push` Hook（自動解析 Git stdin 推送目標分支，抹平 macOS / Windows 差異）
 * - GitHub Actions CI（自動讀取 `GITHUB_BASE_REF` 或 `GITHUB_REF_NAME`）
 * - 手動 CLI 測試（支援 `--branch <target>` 參數覆寫）
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

// TODO(monorepo-multi-pkg): 未來當 @ai-avatar-bot/vue、@ai-avatar-bot/react 準備上架 npm 時：
// 1. 將此處擴充為受控套件註冊表（dir / pkgName / tagPrefixes / enabled），並自動排除 private: true（如 iframe）
// 2. 支援 `--pkg <id>` 參數，配合獨立的 release-sdk.yml / release-vue.yml / release-react.yml 各自守門
// 3. 各套件沿用獨立 Scoped Git Tag 命名空間（@ai-avatar-bot/vue@<version>、@ai-avatar-bot/react@<version>）
const SDK_DIR = 'typescript';
const SDK_TAG_PREFIX = '@ai-avatar-bot/sdk@';
const LEGACY_SDK_TAG_REGEX = /^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;
const sdkPkgPath = path.join(repoRoot, SDK_DIR, 'package.json');

const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m'
};

const ZERO_OID = '0000000000000000000000000000000000000000';
const SEMVER_REGEX = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

/**
 * 解析 SemVer 字串為結構化物件
 * @param {string} raw
 * @returns {{ major: number, minor: number, patch: number, prerelease: string[] } | null}
 */
function parseSemver(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return null;
  }
  const match = SEMVER_REGEX.exec(raw.trim());
  if (match === null) {
    return null;
  }

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);

  if (
    Number.isFinite(major) === false ||
    Number.isFinite(minor) === false ||
    Number.isFinite(patch) === false
  ) {
    return null;
  }

  const prereleaseRaw = typeof match[4] === 'string' ? match[4] : '';
  const prerelease = prereleaseRaw !== '' ? prereleaseRaw.split('.') : [];

  return { major, minor, patch, prerelease };
}

/**
 * 依據 SemVer 2.0.0 規範比較兩個版本號
 * 回傳 1 (a > b), -1 (a < b), 0 (a === b)
 * 注意：正式版嚴格大於同號預覽版（例如 `1.0.0 > 1.0.0-beta.0`）
 * @param {{ major: number, minor: number, patch: number, prerelease: string[] }} a
 * @param {{ major: number, minor: number, patch: number, prerelease: string[] }} b
 * @returns {number}
 */
function compareSemver(a, b) {
  if (a.major !== b.major) {
    return a.major > b.major ? 1 : -1;
  }
  if (a.minor !== b.minor) {
    return a.minor > b.minor ? 1 : -1;
  }
  if (a.patch !== b.patch) {
    return a.patch > b.patch ? 1 : -1;
  }

  const aHasPre = Array.isArray(a.prerelease) && a.prerelease.length > 0;
  const bHasPre = Array.isArray(b.prerelease) && b.prerelease.length > 0;

  if (aHasPre === false && bHasPre === false) {
    return 0;
  }
  if (aHasPre === false && bHasPre === true) {
    return 1;
  }
  if (aHasPre === true && bHasPre === false) {
    return -1;
  }

  const maxLen = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < maxLen; i += 1) {
    const idA = a.prerelease[i];
    const idB = b.prerelease[i];
    if (typeof idA === 'undefined') {
      return -1;
    }
    if (typeof idB === 'undefined') {
      return 1;
    }
    if (idA === idB) {
      continue;
    }

    const isNumA = /^\d+$/.test(idA);
    const isNumB = /^\d+$/.test(idB);

    if (isNumA === true && isNumB === true) {
      const numA = Number(idA);
      const numB = Number(idB);
      return numA > numB ? 1 : -1;
    }
    if (isNumA === true && isNumB === false) {
      return -1;
    }
    if (isNumA === false && isNumB === true) {
      return 1;
    }
    return idA > idB ? 1 : -1;
  }

  return 0;
}

/**
 * 列出倉庫內所有 Git Tag
 * @returns {string[]}
 */
function listGitTags() {
  const result = spawnSync('git', ['tag', '-l'], {
    cwd: repoRoot,
    encoding: 'utf8'
  });

  if (result.status !== 0 || typeof result.stdout !== 'string' || result.stdout.trim() === '') {
    return [];
  }

  return result.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

/**
 * 解析屬於 @ai-avatar-bot/sdk 命名空間的 Git Tag：
 * - 新格式：`@ai-avatar-bot/sdk@<semver>`
 * - 舊格式向下相容：`v<semver>`
 * 其餘非版本標籤（如 `archive/*`）或他套件標籤（如 `@ai-avatar-bot/vue@*`）皆回傳 null。
 * @param {string} tag
 * @returns {{ major: number, minor: number, patch: number, prerelease: string[] } | null}
 */
function parseSdkTag(tag) {
  if (typeof tag !== 'string' || tag.trim() === '') {
    return null;
  }
  const trimmed = tag.trim();
  if (trimmed.startsWith(SDK_TAG_PREFIX) === true) {
    return parseSemver(trimmed.slice(SDK_TAG_PREFIX.length));
  }
  const legacyMatch = LEGACY_SDK_TAG_REGEX.exec(trimmed);
  if (legacyMatch !== null) {
    return parseSemver(legacyMatch[1]);
  }
  return null;
}

/**
 * 取得倉庫內 @ai-avatar-bot/sdk 最新的 SemVer Git Tag（自動忽略非版本標籤及其他套件標籤）
 * @returns {{ tag: string, parsed: { major: number, minor: number, patch: number, prerelease: string[] } } | null}
 */
function getLatestSdkSemverGitTag() {
  const tags = listGitTags();
  if (tags.length === 0) {
    return null;
  }

  let latest = null;
  for (const tag of tags) {
    const parsed = parseSdkTag(tag);
    if (parsed !== null) {
      if (latest === null || compareSemver(parsed, latest.parsed) > 0) {
        latest = { tag, parsed };
      }
    }
  }

  return latest;
}

/**
 * 檢查指定版本是否已有對應的 SDK Git Tag（新 Scoped 格式或舊 v* 格式）
 * @param {string} version
 * @returns {string | null}
 */
function findExistingSdkTag(version) {
  const tags = listGitTags();
  const scopedTag = `${SDK_TAG_PREFIX}${version}`;
  if (tags.includes(scopedTag) === true) {
    return scopedTag;
  }
  const legacyTag = `v${version}`;
  if (tags.includes(legacyTag) === true) {
    return legacyTag;
  }
  return null;
}

/**
 * 判斷指定 git diff 範圍是否異動了 SDK 目錄 (`typescript/`)
 * @param {string[]} diffArgs
 * @returns {'changed' | 'unchanged' | 'unknown'}
 */
function checkSdkDiffRange(diffArgs) {
  const result = spawnSync('git', ['diff', '--name-only', ...diffArgs], {
    cwd: repoRoot,
    encoding: 'utf8'
  });

  if (result.status !== 0 || typeof result.stdout !== 'string') {
    return 'unknown';
  }

  const changedFiles = result.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');

  const prefix = `${SDK_DIR}/`;
  const hasSdkChange = changedFiles.some((filePath) => filePath.startsWith(prefix) === true);
  return hasSdkChange === true ? 'changed' : 'unchanged';
}

/**
 * 檢查本次推送／PR 範圍內是否包含 `typescript/` 目錄異動
 * @param {{ branch: string, localOid: string | null, remoteOid: string | null, source: string }} target
 * @returns {'changed' | 'unchanged' | 'unknown'}
 */
function hasSdkDirectoryChanges(target) {
  if (target.source === 'pre-push') {
    if (
      typeof target.localOid === 'string' &&
      target.localOid !== '' &&
      target.localOid !== ZERO_OID &&
      typeof target.remoteOid === 'string' &&
      target.remoteOid !== '' &&
      target.remoteOid !== ZERO_OID
    ) {
      return checkSdkDiffRange([`${target.remoteOid}..${target.localOid}`]);
    }
    return 'unknown';
  }

  if (target.source === 'ci-pr') {
    return checkSdkDiffRange([`origin/${target.branch}...HEAD`]);
  }

  if (target.source === 'ci-push') {
    const beforeSha =
      typeof process.env.GITHUB_EVENT_BEFORE === 'string'
        ? process.env.GITHUB_EVENT_BEFORE.trim()
        : '';
    if (beforeSha !== '' && beforeSha !== ZERO_OID) {
      return checkSdkDiffRange([`${beforeSha}..HEAD`]);
    }
    return checkSdkDiffRange(['HEAD^..HEAD']);
  }

  return 'unknown';
}

/**
 * 解析此次驗證的目標分支清單
 * @returns {Array<{ branch: string, localOid: string | null, remoteOid: string | null, source: string }>}
 */
function resolvePushTargets() {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--branch' && typeof args[i + 1] === 'string' && args[i + 1] !== '') {
      return [{ branch: args[i + 1].trim(), localOid: null, remoteOid: null, source: 'cli' }];
    }
    if (arg.startsWith('--branch=')) {
      const val = arg.slice('--branch='.length).trim();
      if (val !== '') {
        return [{ branch: val, localOid: null, remoteOid: null, source: 'cli' }];
      }
    }
  }

  // GitHub Actions CI 環境：PR 優先檢查目標基底分支 (GITHUB_BASE_REF)，Push 檢查 GITHUB_REF_NAME
  if (process.env.GITHUB_ACTIONS === 'true') {
    const baseRef = typeof process.env.GITHUB_BASE_REF === 'string' ? process.env.GITHUB_BASE_REF.trim() : '';
    if (baseRef !== '') {
      return [{ branch: baseRef, localOid: null, remoteOid: null, source: 'ci-pr' }];
    }
    const refName = typeof process.env.GITHUB_REF_NAME === 'string' ? process.env.GITHUB_REF_NAME.trim() : '';
    if (refName !== '') {
      return [{ branch: refName, localOid: null, remoteOid: null, source: 'ci-push' }];
    }
  }

  // Git pre-push Hook 環境：從 stdin 讀取 `<local_ref> <local_oid> <remote_ref> <remote_oid>`
  if (process.stdin.isTTY !== true) {
    try {
      const stdinText = fs.readFileSync(0, 'utf8');
      if (typeof stdinText === 'string' && stdinText.trim() !== '') {
        const targets = [];
        const lines = stdinText.split(/\r?\n/);
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed === '') {
            continue;
          }
          const parts = trimmed.split(/\s+/);
          if (parts.length >= 4) {
            const localOid = parts[1];
            const remoteRef = parts[2];
            const remoteOid = parts[3];
            // 若為刪除遠端分支，略過版本檢查
            if (localOid === ZERO_OID) {
              continue;
            }
            if (remoteRef.startsWith('refs/heads/')) {
              targets.push({
                branch: remoteRef.slice('refs/heads/'.length),
                localOid,
                remoteOid,
                source: 'pre-push'
              });
            }
          }
        }
        // 已明確收到 Git pre-push ref 清單：若為純推 Tag 或刪分支（targets 為空）直接回傳空陣列，不再誤退回 HEAD
        return targets;
      }
    } catch (error) {
      // Windows / 特殊終端無可讀 stdin 時安全退回當前 HEAD 分支偵測
      if (process.env.DEBUG_VERSION_GUARD === 'true') {
        console.warn('[Version Guard] Unable to read pre-push stdin, falling back to HEAD:', error);
      }
    }
  }

  // Fallback：讀取本地當前 Git 分支名稱
  const headRes = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
    cwd: repoRoot,
    encoding: 'utf8'
  });
  if (headRes.status === 0 && typeof headRes.stdout === 'string' && headRes.stdout.trim() !== '') {
    return [{ branch: headRes.stdout.trim(), localOid: null, remoteOid: null, source: 'head' }];
  }

  return [];
}

/**
 * 針對單一目標分支執行版本合規性驗證
 * @param {{ branch: string, localOid: string | null, remoteOid: string | null, source: string }} target
 * @param {string} pkgName
 * @param {string} version
 */
function verifyBranch(target, pkgName, version) {
  const { branch } = target;

  if (branch === 'preview') {
    const parsed = parseSemver(version);
    const isValidBeta = version.includes('-beta.') === true && parsed !== null;
    if (isValidBeta === false) {
      console.error(`\n${colors.red}${colors.bold}✖ [Version Guard 攔截] 禁止推送至 "preview" 分支！${colors.reset}`);
      console.error(`${colors.red}  套件 ${pkgName} 當前版本為 "${version}"，不含合規的 "-beta." 預覽版後綴。${colors.reset}`);
      console.error(`${colors.yellow}  💡 修復建議：請於 ${SDK_DIR} 目錄執行：${colors.reset}`);
      console.error(`     ${colors.cyan}cd ${SDK_DIR} && npm version 1.0.0-beta.0 --no-git-tag-version${colors.reset}\n`);
      process.exit(1);
    }

    const existingTag = findExistingSdkTag(version);
    if (existingTag !== null) {
      console.warn(
        `${colors.yellow}⚠ [Version Guard 提醒] Tag "${existingTag}" 已存在；若本次預期發布新 Beta 至 npm，請先遞增版號，否則 release-sdk.yml 將自動略過發布。${colors.reset}`
      );
    }

    console.log(
      `${colors.green}✔ [Version Guard] 分支 "${branch}" 版本驗證通過 (${pkgName}@${version})${colors.reset}`
    );
    return;
  }

  if (branch === 'main') {
    const parsedCurrent = parseSemver(version);
    if (parsedCurrent === null) {
      console.error(`\n${colors.red}${colors.bold}✖ [Version Guard 攔截] 禁止推送至 "main" 分支！${colors.reset}`);
      console.error(`${colors.red}  套件 ${pkgName} 當前版本 "${version}" 非合法的 SemVer 格式。${colors.reset}\n`);
      process.exit(1);
    }

    const hasPrerelease =
      version.includes('-beta') === true ||
      (Array.isArray(parsedCurrent.prerelease) && parsedCurrent.prerelease.length > 0);

    if (hasPrerelease === true) {
      console.error(`\n${colors.red}${colors.bold}✖ [Version Guard 攔截] 禁止將預覽版推送至 "main" 正式分支！${colors.reset}`);
      console.error(`${colors.red}  套件 ${pkgName} 當前版本為 "${version}"，仍包含預覽後綴（如 -beta）。${colors.reset}`);
      console.error(`${colors.yellow}  💡 畢業轉正 SOP：請先拔除 -beta 後綴：${colors.reset}`);
      console.error(`     ${colors.cyan}cd ${SDK_DIR} && npm version 1.0.0 --no-git-tag-version${colors.reset}\n`);
      process.exit(1);
    }

    const latestTagInfo = getLatestSdkSemverGitTag();
    if (latestTagInfo !== null) {
      const cmp = compareSemver(parsedCurrent, latestTagInfo.parsed);
      if (cmp < 0) {
        console.error(`\n${colors.red}${colors.bold}✖ [Version Guard 攔截] 禁止推送至 "main" 正式分支！${colors.reset}`);
        console.error(
          `${colors.red}  套件 ${pkgName} 當前版本 (${version}) 小於最新 SDK Git Tag (${latestTagInfo.tag})，禁止版號倒退。${colors.reset}`
        );
        console.error(`${colors.yellow}  💡 修復建議：請遞增正式版號（patch / minor / major）後再推送。${colors.reset}\n`);
        process.exit(1);
      }
      if (cmp === 0) {
        const sdkDiffStatus = hasSdkDirectoryChanges(target);
        if (sdkDiffStatus === 'unchanged') {
          console.log(
            `${colors.cyan}✔ [Version Guard] 正式分支 "main" 驗證通過：本次未異動 ${SDK_DIR}/ 目錄，維持既有正式版 (${pkgName}@${version} === ${latestTagInfo.tag})，release-sdk.yml 將自動略過重複發布。${colors.reset}`
          );
          return;
        }
        console.error(`\n${colors.red}${colors.bold}✖ [Version Guard 攔截] 禁止推送至 "main" 正式分支！${colors.reset}`);
        console.error(
          `${colors.red}  套件 ${pkgName} 當前版本 (${version}) 等於最新 SDK Git Tag (${latestTagInfo.tag})，且偵測到 ${SDK_DIR}/ 有異動（或無法確認無異動）。${colors.reset}`
        );
        console.error(`${colors.yellow}  💡 修復建議：請遞增正式版號（patch / minor / major）後再推送。${colors.reset}\n`);
        process.exit(1);
      }
    }

    console.log(
      `${colors.green}✔ [Version Guard] 正式分支 "main" 版本驗證通過 (${pkgName}@${version}${
        latestTagInfo !== null ? ` > ${latestTagInfo.tag}` : ''
      })${colors.reset}`
    );
    return;
  }

  console.log(
    `${colors.cyan}ℹ [Version Guard] 目標分支 "${branch}" 非發布守門分支 (preview/main)，略過嚴格版號限制 (${pkgName}@${version})。${colors.reset}`
  );
}

function main() {
  if (fs.existsSync(sdkPkgPath) === false) {
    console.error(`${colors.red}✖ [Version Guard] 找不到套件設定檔: ${sdkPkgPath}${colors.reset}`);
    process.exit(1);
  }

  const rawPkg = fs.readFileSync(sdkPkgPath, 'utf8');
  const pkgData = JSON.parse(rawPkg);
  const pkgName =
    typeof pkgData === 'object' && pkgData !== null && typeof pkgData.name === 'string' && pkgData.name !== ''
      ? pkgData.name
      : '@ai-avatar-bot/sdk';
  const version =
    typeof pkgData === 'object' && pkgData !== null && typeof pkgData.version === 'string'
      ? pkgData.version.trim()
      : '';

  if (version === '') {
    console.error(`${colors.red}✖ [Version Guard] ${sdkPkgPath} 缺少有效的 version 欄位。${colors.reset}`);
    process.exit(1);
  }

  const pushTargets = resolvePushTargets();
  if (pushTargets.length === 0) {
    console.log(`${colors.cyan}ℹ [Version Guard] 未偵測到目標推送分支（例如純推 Tag 或刪除遠端分支），略過檢查。${colors.reset}`);
    process.exit(0);
  }

  for (const target of pushTargets) {
    verifyBranch(target, pkgName, version);
  }
}

main();

