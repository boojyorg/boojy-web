import { useEffect, useMemo, useState } from 'react';
import { usePlatformsPanel } from '../hooks/usePlatformsPanel';
import { detectPlatform, isMobileDevice, type PlatformId, platformIconHtml } from '../lib/platform';
import { GitHubPlatformIcon, PlatformIcon } from './PlatformIcons';

/** Direct asset URLs from the build-time release fetch; `null` when unresolved. */
export interface NotesDownloadUrls {
  macArm64: string | null;
  winX64: string | null;
  linuxAppImageX64: string | null;
  linuxAppImageArm64: string | null;
  linuxDebX64: string | null;
  linuxDebArm64: string | null;
}

interface NotesPlatform {
  /** Row id; also the icon key (`mac…` / `windows…` / `linux…`). */
  id: string;
  /** Detected platform this row is the default download for, if any. */
  detects?: PlatformId;
  name: string;
  label: string;
  /** Shown first in the line under the button, e.g. "Apple Silicon". */
  meta: string;
  href: string;
}

const RELEASES_URL = 'https://github.com/boojyorg/boojy-notes/releases/latest';

// Windows-on-ARM has no dedicated build; the x64 installer runs under emulation.
function normalize(platform: PlatformId): PlatformId {
  return platform === 'windows-arm64' ? 'windows-x64' : platform;
}

/**
 * With Windows chosen: why SmartScreen warns (the installer is unsigned) and how to check the
 * file first. One line until opened; a native disclosure, so keys and screen readers work.
 */
function WindowsWarningHelp({ installerUrl }: { installerUrl: string | null }) {
  const file = installerUrl?.split('/').pop();
  return (
    <details className="dl-windows-help">
      <summary>
        <svg
          className="dl-windows-help-icon"
          viewBox="0 0 24 24"
          width="14"
          height="14"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" />
        </svg>
        Why does Windows show a warning?
      </summary>
      <div className="dl-windows-help-body">
        <p>
          The Windows installer isn’t signed yet, so Windows can’t confirm who published it and may
          stop it with “Windows protected your PC”. Check the file before you run it:
        </p>
        <ol>
          <li>
            Download it only from this page or from{' '}
            <a href={RELEASES_URL} target="_blank" rel="noreferrer">
              Boojy Notes’ releases on GitHub
            </a>
            , where the button above gets it.
          </li>
          <li>
            In PowerShell, in your Downloads folder, run{' '}
            <code>Get-FileHash {file ?? '"the installer’s name"'}</code> and compare the result with
            the SHA-256 GitHub shows beside that file.
          </li>
          <li>
            If they match and you trust Boojy Notes, choose More info, then Run anyway. If they
            differ, or Windows says it found a virus or other threat, delete the file and don’t run
            it.
          </li>
        </ol>
      </div>
    </details>
  );
}

interface Props {
  /** Display version from the build-time release fetch, e.g. `v0.10` (lands in static HTML). */
  version: string;
  urls: NotesDownloadUrls;
}

/**
 * Download CTA for /notes/. Boojy Notes is a desktop app (macOS, Windows, Linux); the
 * browser build at notes.boojy.org is a development target that keeps notes in browser
 * storage, so the site doesn't offer it.
 *
 * The button depends on what the visitor is on, detected on mount:
 * - a desktop with a build → "Download for <OS>" pointing straight at the installer
 *   (click-to-confirm: picking a row in "Other platforms" only swaps the target);
 * - a phone or tablet → no button, a line saying it's a desktop app;
 * - anything else (Intel Mac, unknown OS, and the SSR/no-JS HTML) → a plain "Download"
 *   that opens the platform list (or goes to GitHub releases without JS).
 * Linux defaults to the AppImage, which runs on any distro; the .deb is in the list.
 */
export function NotesDownload({ version, urls }: Props) {
  const { panelRef, toggleRef, toggle, close, panelClassName } = usePlatformsPanel();

  // Real (version-stamped) asset URLs; if the fetch failed, fall back to the releases page
  // so no affordance is ever a dead link. Memoised as a stable effect dependency.
  const platforms = useMemo<NotesPlatform[]>(
    () => [
      {
        id: 'mac-arm64',
        detects: 'mac-arm64',
        name: 'macOS',
        label: 'Apple Silicon',
        meta: 'Apple Silicon',
        href: urls.macArm64 ?? RELEASES_URL,
      },
      {
        id: 'windows-x64',
        detects: 'windows-x64',
        name: 'Windows',
        label: '10 and later',
        meta: 'Windows 10 and later',
        href: urls.winX64 ?? RELEASES_URL,
      },
      {
        id: 'linux-appimage-x64',
        detects: 'linux',
        name: 'Linux',
        label: 'AppImage · x64',
        meta: 'AppImage',
        href: urls.linuxAppImageX64 ?? RELEASES_URL,
      },
      {
        id: 'linux-appimage-arm64',
        detects: 'linux-arm64',
        name: 'Linux',
        label: 'AppImage · ARM',
        meta: 'AppImage · ARM',
        href: urls.linuxAppImageArm64 ?? RELEASES_URL,
      },
      {
        id: 'linux-deb-x64',
        name: 'Linux',
        label: '.deb · x64',
        meta: '.deb',
        href: urls.linuxDebX64 ?? RELEASES_URL,
      },
      {
        id: 'linux-deb-arm64',
        name: 'Linux',
        label: '.deb · ARM',
        meta: '.deb · ARM',
        href: urls.linuxDebArm64 ?? RELEASES_URL,
      },
    ],
    [urls],
  );

  // Empty until a platform resolves (detection on mount, or a pick from the list).
  const [selected, setSelected] = useState<NotesPlatform | null>(null);
  const [mobile, setMobile] = useState(false);

  const selectPlatform = (platform: NotesPlatform) => {
    setSelected(platform);
    close();
  };

  useEffect(() => {
    if (isMobileDevice()) {
      setMobile(true);
      return;
    }
    const detected = normalize(detectPlatform());
    const match = platforms.find((item) => item.detects && item.detects === detected);
    if (match) setSelected(match);
  }, [platforms]);

  return (
    <div className="dl">
      {mobile && !selected ? (
        <p className="notes-desktop-note">A desktop app for macOS, Windows and Linux.</p>
      ) : (
        <div className="hero-buttons">
          {selected ? (
            <a className="btn-solid btn-notes btn-notes-download" href={selected.href}>
              <span className="btn-label">
                <span
                  className="download-icon"
                  // biome-ignore lint/security/noDangerouslySetInnerHtml: trusted local SVG string
                  dangerouslySetInnerHTML={{ __html: platformIconHtml(selected.id as PlatformId) }}
                />
                <span>Download for {selected.name}</span>
              </span>
            </a>
          ) : (
            <a
              className="btn-solid btn-notes btn-notes-download"
              href={RELEASES_URL}
              onClick={toggle}
            >
              <span className="btn-label">
                <span>Download</span>
              </span>
            </a>
          )}
        </div>
      )}
      <p className="dl-meta">
        {selected ? `${selected.meta} · ` : ''}
        {version} · Beta ·{' '}
        <a href="#" className="other-platforms-link" ref={toggleRef} onClick={toggle}>
          Other platforms
        </a>
      </p>
      {selected?.id === 'windows-x64' && <WindowsWarningHelp installerUrl={urls.winX64} />}
      <div className={panelClassName} ref={panelRef}>
        {platforms.map((platform) => (
          <a
            key={platform.id}
            href={platform.href}
            className={`platform-item${selected?.id === platform.id ? ' selected' : ''}`}
            data-platform={platform.id}
            onClick={(event) => {
              event.preventDefault();
              selectPlatform(platform);
            }}
          >
            <PlatformIcon platform={platform.id} />
            <span>
              <strong>{platform.name}</strong> {platform.label}
            </span>
          </a>
        ))}
        <a
          className="platform-item platform-github"
          href="https://github.com/boojyorg/boojy-notes/releases"
          target="_blank"
          rel="noreferrer"
        >
          <GitHubPlatformIcon />
          <span>
            <strong>GitHub</strong> All releases
          </span>
        </a>
      </div>
    </div>
  );
}
