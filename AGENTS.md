# Shared slim header: HITOP / KTOP

Applies to AI edits by Gemini, Aside/Codex, Claude, and others. Source of truth: `assets/css/common-header.css`. Only `property-main.html` opts in during this trial; do not migrate another page or push to GitHub before the owner reviews both offices and the category tabs.

- Preserve the existing 56px, edge-to-edge, single-row, sticky header. No floating side margins or rounded outer corners. Keep the body layout and all unrelated JavaScript unchanged.
- Set `<html data-office="ktop">` only for the exact URL parameter `office=ktop`; otherwise use `<html data-office="hitop">`. KTOP background is `#152960`; HITOP is `#123F3C` with gold accent `#C9A84C`. Do not replace existing `OfficeConfig` or `data-office-theme` behavior.
- HITOP's left mark must show the existing gold HT image at `assets/images/hitop-logo.png`. KTOP retains its K letter mark. Do not substitute a gray H glyph.
- All right-side links/buttons use one restrained surface and border, 32px height, and one line. Do not add colored leading dots, colored icon blocks, or multicolored button fills. Preserve labels, URLs, IDs, auth hooks, and the user-configurable navigation order.
- Retain the HITOP 업무일지 link, the KTOP diary link, authenticated 로그아웃 button, and HITOP 앱 설치 control in the right-side navigation. The install control uses the existing `[data-hitop-install-slot]` hook; do not duplicate installation logic or force it to appear when the existing installer hides it for KTOP/installed states.
- Preserve the original `#globalPropertySearchToolbar` name/phone customer search, bottom shared menu, and Claude duet launcher. Do not remove existing script imports, mounts, or app behavior.
- Category tabs (전체매물, 상가, 택지, 주거, 공장·창고, 지식산업센터, 기타) must update the card and selected state. The 매물목록 link must carry `mainCategory` and office in its URL and save the filter state when sessionStorage works. A storage exception must not block native link navigation or show a false “종류 선택을 전달할 수 없습니다” error; the destination may require manual filter selection if storage is disabled.
- Scope CSS to the opted-in header, preserve `[hidden]` behavior, and bump the CSS `?v=` query on edits. Verify both `?office=hitop` and `?office=ktop` at desktop and mobile widths, including auth-injected controls and category navigation. Keep a restore point before future edits.
