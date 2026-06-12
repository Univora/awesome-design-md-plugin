# Security Policy

## Supported Versions

Only the latest release receives security fixes. Older versions are not
patched.

| Version | Supported |
|---|---|
| `latest 0.x` | ✅ |
| older `0.x`  | ❌ |

## Reporting a Vulnerability

**Please do not file a public GitHub issue for security vulnerabilities.**

Use GitHub's private vulnerability reporting:

1. Open the repository's **Security** tab
2. Click **Report a vulnerability**
3. Describe the issue, including reproduction steps and impact

You can expect:

- Acknowledgement within 7 days
- Status update within 14 days
- Coordinated disclosure once a fix is available

## Scope

In scope:

- The plugin runtime (`src/`, `scripts/`, `commands/`)
- The bundled `sources/upstream/awesome-design-md/` snapshot integrity
- CI / release-please misconfiguration that could ship tampered artifacts

Out of scope:

- Issues in upstream design content — report those to
  [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md/issues)
- Vulnerabilities in third-party dependencies without a plausible local impact
- Theoretical attacks with no demonstrable scenario

## Acknowledgement

Reporters who follow this process and submit reproducible findings will be
credited in the release notes for the fix (unless they prefer to stay
anonymous).
