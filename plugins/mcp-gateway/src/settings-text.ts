import { tr } from "./i18n.js";

function parse(address: string): URL | null {
  try {
    return new URL(address.trim());
  } catch {
    return null;
  }
}

export function addressLabel(address: string): string {
  const url = parse(address);
  if (url === null) return address;
  const path = url.pathname === "/" ? "" : url.pathname;
  return `${url.host}${path}`;
}

const GENERIC_LABELS = new Set(["mcp", "api", "www", "app", "server"]);

export function nameFromAddress(address: string): string {
  const url = parse(address);
  if (url === null) return "";
  const { hostname } = url;
  if (
    hostname === "localhost" ||
    /^[\d.]+$/u.test(hostname) ||
    hostname.includes(":")
  ) {
    return url.port === "" ? hostname : `${hostname}:${url.port}`;
  }
  const labels = hostname.split(".");
  const meaningful = labels
    .slice(0, -1)
    .filter((label) => !GENERIC_LABELS.has(label));
  const picked = meaningful.at(-1) ?? labels[0] ?? hostname;
  return picked.charAt(0).toUpperCase() + picked.slice(1);
}

export interface SignInSummary {
  issuer: string;
  renews: boolean;
  expiresAt: number | null;
  needsMoreAccess: boolean;
}

export function signInLabel(
  signIn: SignInSummary | null,
  needsSignIn: boolean,
  now: number = Date.now(),
): string {
  if (signIn === null) {
    return needsSignIn
      ? tr(
          "bb signs in and keeps the token. Agents never see it.",
          "bb выполнит вход и сохранит токен. Агенты его не видят.",
        )
      : tr("Not signed in", "Вход не выполнен");
  }
  if (needsSignIn) {
    return tr(
      "The sign-in ended. Sign in again.",
      "Сессия входа завершилась. Войдите снова.",
    );
  }
  if (signIn.needsMoreAccess) {
    return tr(
      "Signed in · a tool needs more access",
      "Вход выполнен · инструменту нужно больше прав",
    );
  }
  if (signIn.renews) {
    return tr(
      "Signed in · renews by itself",
      "Вход выполнен · обновляется автоматически",
    );
  }
  if (signIn.expiresAt === null) return tr("Signed in", "Вход выполнен");
  if (signIn.expiresAt <= now) {
    return tr(
      "The sign-in ended. Sign in again.",
      "Сессия входа завершилась. Войдите снова.",
    );
  }
  const time = new Date(signIn.expiresAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return tr(`Signed in · until ${time}`, `Вход выполнен · до ${time}`);
}

export interface SignInEvent {
  connectionId: string;
  outcome: "signed_in" | "signed_out" | "failed";
  message: string | null;
}

export function signInEvent(payload: unknown): SignInEvent | null {
  if (typeof payload !== "object" || payload === null) return null;
  if (!("connectionId" in payload) || !("outcome" in payload)) return null;
  const { connectionId, outcome } = payload;
  if (typeof connectionId !== "string") return null;
  if (
    outcome !== "signed_in" &&
    outcome !== "signed_out" &&
    outcome !== "failed"
  )
    return null;
  const message =
    "message" in payload && typeof payload.message === "string"
      ? payload.message
      : null;
  return { connectionId, outcome, message };
}
