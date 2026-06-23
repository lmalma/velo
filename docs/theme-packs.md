# Theme packs

Theme packs are a **plugin** type for Velo. They are pure data — a JSON file
describing accent colors for light and dark mode — so installing one is as safe
as changing a setting (no code runs).

## Installing

1. Open Velo's app-data directory and create a `themes` folder if it doesn't
   exist:
   - **Windows:** `%APPDATA%\com.velomail.app\themes`
   - **macOS:** `~/Library/Application Support/com.velomail.app/themes`
   - **Linux:** `~/.local/share/com.velomail.app/themes`
2. Drop a theme pack `.json` file into that folder.
3. Restart Velo. The theme appears as an accent swatch under
   **Settings → Appearance → Accent color**, and is listed under
   **Settings → Plugins**.

Invalid files are skipped (never fatal), and a pack whose `id` matches a built-in
theme is ignored.

## Format

```json
{
  "id": "ocean",
  "name": "Ocean",
  "author": "you@example.com",
  "version": "1.0.0",
  "swatch": "#0077b6",
  "light": {
    "accent": "#0077b6",
    "accentHover": "#023e8a",
    "accentLight": "#caf0f8",
    "bgSelected": "rgba(202, 240, 248, 0.65)",
    "sidebarActive": "#0077b6"
  },
  "dark": {
    "accent": "#48cae4",
    "accentHover": "#00b4d8",
    "accentLight": "#03045e",
    "bgSelected": "rgba(3, 4, 94, 0.55)",
    "sidebarActive": "#48cae4"
  }
}
```

| Field     | Required | Notes                                                |
|-----------|----------|------------------------------------------------------|
| `id`      | yes      | Unique; must not collide with a built-in theme id    |
| `name`    | yes      | Shown as the swatch tooltip and in Settings          |
| `swatch`  | yes      | Hex color of the selector dot                        |
| `light` / `dark` | yes | Five color tokens each (see example)             |
| `author` / `version` | no | Metadata only                                   |

An example you can copy is in [`examples/ocean.theme.json`](examples/ocean.theme.json).
