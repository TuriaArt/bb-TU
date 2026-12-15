import { formatNumber } from "@bb/i18n";
import { setLocale, useTranslation } from "@bb/i18n/react";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import GithubIcon from "@hugeicons/core-free-icons/GithubIcon";
import NewTwitterIcon from "@hugeicons/core-free-icons/NewTwitterIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { DASHBOARD_PATH } from "../lib/connect-return-to";
import {
  compareLinks,
  guideFooterLinks,
  guideMenu,
  type ContentLink,
} from "./content-links";
import { DiscordLink, DownloadLink, GitHubLink, XLink } from "./cta";
import { MobileAppLink } from "./mobile-app-link";
import { useDesktopPlatform } from "./desktop-platform";
import { DOWNLOAD_PAGE_PATH, GITHUB_STARS, formatStarCount } from "./site";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";

type SiteNavPage = "blog" | "changelog" | "plugins" | "plugin-guide" | "guides";

function NavMenu({
  label,
  inSection,
  children,
}: {
  label: string;
  inSection: boolean;
  children: ReactNode;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !menu.current?.contains(event.target)
      ) {
        menu.current?.removeAttribute("open");
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (isNonImeKey(event, "Escape") && menu.current?.open) {
        menu.current.removeAttribute("open");
        menu.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);
  return (
    <details
      className="nav-menu"
      ref={menu}
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          event.currentTarget.removeAttribute("open");
        }
      }}
    >
      <summary className={inSection ? "nav-current" : undefined}>
        {label}
        <HugeiconsIcon icon={ArrowDown01Icon} aria-hidden />
      </summary>
      <div className="nav-menu-panel">{children}</div>
    </details>
  );
}

function PluginsMenu({ current }: { current?: SiteNavPage }) {
  const { t } = useTranslation();
  return (
    <NavMenu
      label={t("web.nav.plugins", "Plugins")}
      inSection={current === "plugins" || current === "plugin-guide"}
    >
      <a
        href="/marketplace"
        aria-current={current === "plugins" ? "page" : undefined}
      >
        {t("web.nav.marketplace", "Marketplace")}
      </a>
      <a
        href="/plugin-guide"
        aria-current={current === "plugin-guide" ? "page" : undefined}
      >
        {t("web.nav.buildingPlugins", "Building plugins")}
      </a>
    </NavMenu>
  );
}

const INLINE_SUBMENU_QUERY = "(max-width: 760px)";

function opensOnHover(event: ReactPointerEvent<HTMLElement>) {
  return (
    event.pointerType === "mouse" &&
    !window.matchMedia(INLINE_SUBMENU_QUERY).matches
  );
}

function GuidesMenu({
  current,
  path,
}: {
  current?: SiteNavPage;
  path?: string;
}) {
  const { t } = useTranslation();
  const menu = guideMenu(t);
  const [openGroup, setOpenGroup] = useState(
    menu.find(
      (item): item is Extract<typeof item, { links: ContentLink[] }> =>
        "links" in item && item.links.some((link) => link.href === path),
    )?.id ?? null,
  );
  useEffect(() => {
    if (window.matchMedia(INLINE_SUBMENU_QUERY).matches) {
      setOpenGroup(null);
    }
  }, []);
  return (
    <NavMenu
      label={t("web.nav.guides", "Guides")}
      inSection={current === "guides"}
    >
      {menu.map((group) => {
        if (!("links" in group)) {
          return (
            <a
              key={group.href}
              href={group.href}
              aria-current={path === group.href ? "page" : undefined}
              onPointerEnter={(event) => {
                if (opensOnHover(event)) {
                  setOpenGroup(null);
                }
              }}
            >
              {group.label}
            </a>
          );
        }
        const open = openGroup === group.id;
        return (
          <div
            key={group.id}
            className={open ? "nav-sub open" : "nav-sub"}
            onPointerEnter={(event) => {
              if (opensOnHover(event)) {
                setOpenGroup(group.id);
              }
            }}
          >
            <button
              type="button"
              className="nav-sub-trigger"
              aria-expanded={open}
              onClick={() => setOpenGroup(open ? null : group.id)}
            >
              {group.label}
              <HugeiconsIcon icon={ArrowRight01Icon} aria-hidden />
            </button>
            <div className="nav-sub-panel">
              {group.links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  aria-current={path === link.href ? "page" : undefined}
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        );
      })}
    </NavMenu>
  );
}

export function GitHubStarsLink({ stars }: { stars: number }) {
  const { locale, tp } = useTranslation();
  return (
    <GitHubLink
      placement="nav"
      className="nav-icon-button nav-github-stars"
      aria-label={tp(
        "web.nav.githubStars",
        stars,
        { one: "GitHub, {stars} star", other: "GitHub, {stars} stars" },
        { stars: formatNumber(stars, undefined, locale) },
      )}
    >
      <HugeiconsIcon icon={GithubIcon} />
      <span className="nav-star-count" aria-hidden="true">
        {formatStarCount(stars)}
      </span>
    </GitHubLink>
  );
}

export function LanguageToggle({
  className = "nav-icon-button nav-lang-toggle",
}: {
  className?: string;
}) {
  const { locale, t } = useTranslation();
  const nextLocale = locale === "ru" ? "en" : "ru";
  const label =
    locale === "ru"
      ? t("web.lang.switchToEn", "Switch language to English")
      : t("web.lang.switchToRu", "Switch language to Russian");
  return (
    <button
      type="button"
      className={className}
      onClick={() => setLocale(nextLocale)}
      aria-label={label}
      title={label}
    >
      {locale === "ru" ? "RU" : "EN"}
    </button>
  );
}

export function SiteNav({
  current,
  path,
}: {
  current?: SiteNavPage;
  path?: string;
}) {
  const { t } = useTranslation();
  return (
    <nav className="nav nav-sticky nav-centered">
      <a className="logo" href="/" aria-label="bb">
        <span className="bb-mark logo-mark" />
      </a>
      <div className="nav-links">
        <PluginsMenu current={current} />
        <GuidesMenu current={current} path={path} />
        <a
          className={current === "blog" ? "nav-current" : undefined}
          href="/blog"
        >
          {t("web.nav.blog", "Blog")}
        </a>
        <a
          className={
            current === "changelog" ? "nav-current nav-wide" : "nav-wide"
          }
          href="/changelog"
        >
          {t("web.nav.changelog", "Changelog")}
        </a>
        <a href={DASHBOARD_PATH}>{t("web.nav.signIn", "Sign in")}</a>
      </div>
      <div className="nav-actions">
        <LanguageToggle />
        <GitHubStarsLink stars={GITHUB_STARS} />
        <a
          className="btn btn-primary btn-sm nav-download"
          href={DOWNLOAD_PAGE_PATH}
        >
          {t("web.nav.download", "Download")}
        </a>
      </div>
    </nav>
  );
}

function FooterColumn({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="footer-column">
      <h2 className="footer-title">{title}</h2>
      <ul>{children}</ul>
    </div>
  );
}

function FooterLinks({
  links,
  current,
}: {
  links: ContentLink[];
  current: string | undefined;
}) {
  return links.map((link) => (
    <li key={link.href}>
      <a
        href={link.href}
        aria-current={link.href === current ? "page" : undefined}
      >
        {link.label}
      </a>
    </li>
  ));
}

export function SiteFooter({ current }: { current?: string }) {
  const { locale, t } = useTranslation();
  const platform = useDesktopPlatform();
  const comparisons = compareLinks(t);
  return (
    <footer className="footer">
      <span className="bb-mark footer-mark" aria-hidden="true" />
      <FooterColumn title={t("web.footer.product", "Product")}>
        <li>
          <DownloadLink placement="footer" platform={platform}>
            {t("web.nav.download", "Download")}
          </DownloadLink>
        </li>
        <li>
          <MobileAppLink placement="footer" platform="ios">
            iPhone app
          </MobileAppLink>
        </li>
        <li>
          <MobileAppLink placement="footer" platform="android">
            Android app
          </MobileAppLink>
        </li>
        <li>
          <a href="/marketplace">{t("web.nav.plugins", "Plugins")}</a>
        </li>
        <li>
          <a
            href="/plugin-guide"
            aria-current={current === "/plugin-guide" ? "page" : undefined}
          >
            {t("web.nav.buildingPlugins", "Building plugins")}
          </a>
        </li>
        <li>
          <a href="/changelog">{t("web.nav.changelog", "Changelog")}</a>
        </li>
        <li>
          <a href={DASHBOARD_PATH}>{t("web.nav.signIn", "Sign in")}</a>
        </li>
      </FooterColumn>
      <FooterColumn title={t("web.footer.guides", "Guides")}>
        <FooterLinks links={guideFooterLinks(t)} current={current} />
      </FooterColumn>
      <FooterColumn title={t("web.footer.compare", "Compare")}>
        <FooterLinks links={comparisons} current={current} />
      </FooterColumn>
      <FooterColumn title={t("web.footer.community", "Community")}>
        <li>
          <a href="/blog">{t("web.nav.blog", "Blog")}</a>
        </li>
        <li>
          <GitHubLink placement="footer">GitHub</GitHubLink>
        </li>
        <li>
          <DiscordLink placement="footer">Discord</DiscordLink>
        </li>
        <li>
          <XLink placement="footer" aria-label="X">
            <HugeiconsIcon
              icon={NewTwitterIcon}
              className="footer-x"
              aria-hidden="true"
            />
          </XLink>
        </li>
      </FooterColumn>
      <FooterColumn title={t("web.footer.legal", "Legal")}>
        <li>
          <a href="/privacy">{t("web.footer.privacy", "Privacy")}</a>
        </li>
        <li>
          <a href="/brand">{t("web.footer.brandAssets", "Brand assets")}</a>
        </li>
        <li>
          <a href="https://github.com/get-bb/bb/blob/main/LICENSE">
            {t("web.footer.softwareLicense", "Software License")}
          </a>
        </li>
      </FooterColumn>
      <div className="footer-bottom">
        <p className="footer-publisher">
          © {new Date().getFullYear()} Terragon Labs, Inc.
        </p>
        <div className="footer-lang">
          <button
            type="button"
            className={`footer-lang-btn${locale === "ru" ? " is-active" : ""}`}
            onClick={() => setLocale("ru")}
            aria-pressed={locale === "ru"}
          >
            RU
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            className={`footer-lang-btn${locale === "en" ? " is-active" : ""}`}
            onClick={() => setLocale("en")}
            aria-pressed={locale === "en"}
          >
            EN
          </button>
        </div>
      </div>
    </footer>
  );
}
