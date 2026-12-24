# <img src="assets/readme/icon.png" width="42" height="42" alt=""> とく Ebook Reader

Read EPUB, HTMLZ, and plain text books in your browser. Switch between horizontal and vertical writing, look up words with a dictionary extension, and keep highlights, notes, and reading statistics alongside each book.

とく is a fork of [TTU Reader](https://github.com/ttu-ttu/ebook-reader). It keeps TTU's default `ttu-reader-data` storage folder. You can read locally without an account, install the reader as a web app, and use it offline.

[Quick start](#quick-start) · [Keyboard shortcuts](#keyboard-shortcuts) · [Reading settings](#reading-settings) · [Backups and sync](#backups-and-sync) · [Troubleshooting](#troubleshooting) · [Development](#development) · [Self-hosting](#self-hosting)

## Quick start

1. **Import a book.** In the library, choose **Import → Import File(s)** or drag an `.epub`, `.htmlz`, or `.txt` file onto the page. On supported browsers, you can also import a folder. To restore an exported ZIP, use **Import Backup**.
2. **Set up your shelves.** **Up next** shows up to five recently opened, unfinished books. Under **Your shelves**, create collections and sort each one by title, language, progress, or when you opened or added a book. Use **All books** to browse the full library.
3. **Open a book and choose a layout.** Open **Aa** in the reader toolbar to choose continuous scrolling or paginated reading and set the writing direction. In paginated mode, press the left arrow to advance through vertical text.
4. **Find a passage.** Expand nested chapters in the table of contents, search the book text, or use **Jump to Position** to enter a character number. Follow a recognized footnote link to preview the note or jump to it.
5. **Mark your place.** Press **B** to save a bookmark and **R** to return. To keep several passages, select text within a single section and choose a highlight color. Add an optional Markdown note. The **Annotations** panel lets you search, filter by section or color, and jump back to a passage.

The reader opens the last book when available. **More reader actions** contains bookmarks, the image gallery, and completion controls. Restarting a finished book keeps its annotations and reading history. Use **Back to library** to switch books. Before reading offline, open the installed or hosted app online and load the book and fonts you plan to use.

## Keyboard shortcuts

[Reading](#reading) · [Navigation](#navigation) · [Highlights and notes](#highlights-and-notes) · [Gallery and statistics](#gallery-and-statistics) · [Library and dialogs](#library-and-dialogs)

Reader shortcuts use physical key positions where available. Press one key at a time without modifiers unless a combination is shown. If a shortcut stops working, close any open dialog or gallery and click back into the book.

### Reading

| Key   | Action                                                                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------- |
| `B`   | Save or replace the book's bookmark. In paginated mode, **Selection to Bookmark** lets you bookmark the selected passage. |
| `R`   | Return to the saved bookmark.                                                                                             |
| `T`   | Pick a reading point, then click or tap the desired spot. In continuous mode, enable **Custom Reading Point** first.      |
| `P`   | Pause or resume the reading tracker.                                                                                      |
| `F`   | Freeze or release the position used by the tracker while you look elsewhere in the book.                                  |
| `Esc` | Close a footnote preview.                                                                                                 |

Enable **Settings → Statistics → Enable Statistics** to show the tracker in the reader footer. Click Play once to start, or Pause to stop the timer. The chart button opens session details and temporarily pauses tracking. Freezing a position and pausing the timer are separate controls. The footer switches from `MM:SS` to `HH:MM:SS` at one hour.

**Tracker Auto Pause** pauses when the reader tab is hidden in Moderate mode. Strict mode also pauses when you switch windows. In either mode, turn on **Dictionary Detection** to pause during a visible Yomitan, Yomichan or jpdb lookup. Tracking resumes after the last popup closes if the reader is active and the tracker was running. Yomitan’s Secure Container can prevent the reader from seeing popups. With Dictionary Detection off, lookups leave the timer alone. Idle time and skip limits apply independently.

### Navigation

Use these keys in **either reading mode**. In continuous mode a page step scrolls about 95% of the reading area, keeping a little overlap.

| Key         | Horizontal writing | Vertical writing |
| ----------- | ------------------ | ---------------- |
| `Page Down` | Next page          | Next page        |
| `Page Up`   | Previous page      | Previous page    |
| `N`         | Previous chapter   | Next chapter     |
| `M`         | Next chapter       | Previous chapter |

**Paginated mode** adds directional page turns. Left and right follow the writing direction.

| Key                                          | Horizontal writing           | Vertical writing             |
| -------------------------------------------- | ---------------------------- | ---------------------------- |
| `←`                                          | Previous page                | Next page                    |
| `→`                                          | Next page                    | Previous page                |
| `↑`                                          | Previous page                | Previous page                |
| `↓`                                          | Next page                    | Next page                    |
| `Enter` or `Space` on the continuation arrow | Continue to the next section | Continue to the next section |

The paginated reader also maps `A` to `←` and `D` to `→`. The auto-scroll shortcuts can intercept these letters, so use the arrow keys for reliable page turns.

**Continuous mode**

| Key     | Action                      |
| ------- | --------------------------- |
| `Space` | Start or stop auto-scroll.  |
| `A`     | Increase auto-scroll speed. |
| `D`     | Decrease auto-scroll speed. |

### Highlights and notes

Select text with the mouse or touch. While the color toolbar is visible, press a number to save the highlight and open its note editor. Press `Esc` to keep just the highlight.

| `1` Yellow | `2` Green | `3` Blue    | `4` Pink | `5` Violet |
| ---------- | --------- | ----------- | -------- | ---------- |
| Parse      | Connect   | Investigate | Critique | Compress   |

| Where                                         | Key                | Action                                                                               |
| --------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------ |
| Focused highlight                             | `Enter` or `Space` | Open its note card.                                                                  |
| Open card                                     | `E`                | Add or edit a note. You can also double-click the highlight.                         |
| Open card                                     | `S`                | Expand or collapse a long note.                                                      |
| Open card                                     | `Esc`              | Close the card.                                                                      |
| Note editor or Annotations panel editor       | `Enter`            | Save the note.                                                                       |
| Either editor                                 | `Shift` + `Enter`  | Insert a line break.                                                                 |
| Either editor                                 | `Esc`              | Cancel the edit.                                                                     |
| Popup editor                                  | `Delete`           | **Immediately delete the entire highlight and note.** Use `Backspace` to erase text. |
| Focused resize handle in the popup editor     | Arrow keys         | Resize by 16 pixels. Hold `Shift` to resize by 32 pixels.                            |
| Focused **Show more** or **Show less** button | `Enter` or `Space` | Expand or collapse the note.                                                         |

After expanding a note with `S`, press `Shift` + `Tab` from **Show less** to focus the **expanded note text**. These keys then scroll the note independently of the book.

| Key                            | Action                                   |
| ------------------------------ | ---------------------------------------- |
| `↑` / `↓`                      | Scroll up / down one line.               |
| `Page Up` or `Shift` + `Space` | Scroll up one page.                      |
| `Page Down` or `Space`         | Scroll down one page.                    |
| `Home` / `End`                 | Jump to the beginning / end of the note. |

Outside the editor, navigating the book also dismisses an open note card or footnote preview. This includes the arrow keys, `Page Up`, `Page Down`, `Home`, `End`, `A`, `D`, `N`, `M`, and `R`.

### Gallery and statistics

| Where         | Key                      | Action                                                                                                |
| ------------- | ------------------------ | ----------------------------------------------------------------------------------------------------- |
| Image gallery | `←`, `↑`, or `Page Up`   | Previous image.                                                                                       |
| Image gallery | `→`, `↓`, or `Page Down` | Next image.                                                                                           |
| Image gallery | `Esc`                    | Close the gallery.                                                                                    |
| Statistics    | `T`                      | Cycle through Today, This Week, This Month, and This Year. Choose Custom in settings for other dates. |
| Statistics    | `A`                      | Cycle the summary grouping through None, Date, and Title.                                             |

### Library and dialogs

| Where                                  | Key                     | Action                                                                                |
| -------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------- |
| Library or collection search field     | `Esc`                   | Clear the search.                                                                     |
| Collection name field                  | `Enter`                 | Save a collection with a nonempty name.                                               |
| Arrange collections                    | `Space` or `Enter`      | Pick up or drop the focused collection. Choose **Done** to save the order.            |
| While moving a collection              | `↑` / `↓`               | Move it up / down one position.                                                       |
| While moving a collection              | `Esc`                   | Cancel the current move and restore its previous order.                               |
| Collection, export, or restart dialogs | `Tab` / `Shift` + `Tab` | Move forward / backward through controls within the dialog.                           |
| Collection, export, or restart dialogs | `Esc`                   | Dismiss the dialog. In a collection, cancel a move or clear the focused search first. |
| Jump to Position                       | `Enter`                 | Confirm the character number.                                                         |
| Storage password field                 | `Enter`                 | Unlock the storage source.                                                            |

## Reading settings

Open **Aa** in the reader toolbar to preview changes on the current passage. Choose a theme, adjust type and spacing, or switch writing direction and reading mode. **More typography** includes the secondary font, paragraph indentation, justification and vertical text options.

Margin presets scale with the screen. The text width or height slider scales with the available reading area. Type a pixel value to keep either dimension fixed. Changes save as you make them. **Undo** restores the settings you had when you opened the panel, and **Reset appearance** restores the panel defaults. Use **Done** or **Escape** to return to reading.

- **Settings → Reader** — Choose a theme and primary and secondary fonts here or in **Aa**. The language menu beside **Fonts** changes the sample passage, theme swatches and font previews here and in **Aa**. Your book stays in its original language. **Fallback** means the font lacks the letters in the sample. **Partial** means it covers only some of the characters. **Unverified** means the browser could not check coverage. **Manage fonts** lets you drop in a font file, preview it and assign it to either group. For an installed font, choose **System font…** and enter its name. **New theme** starts from your current colors. Choose another starting theme or adjust the colors in the preview, then select **Save theme** to apply it. Select a custom theme to edit or delete it. Reader settings also control bookmarks, navigation, page transitions, the character counter and screen wake lock.
- **Language study** — Try a dictionary extension such as Yomitan. Use **Hide furigana** to practice reading without ruby hints, **Hover Focus** to follow a passage, or **Blur image** to hide illustrations until you reveal them. Adjust **Annotation Hover Delay** if notes appear while you're looking up words.
- **Sound** — Turn app sounds on or off, adjust volume, and preview page-turn sounds independently of the page animation.
- **Statistics** — Set reading goals, configure automatic pauses, and choose how to handle idle time, dictionary lookups, and large jumps. Review time, characters read, and speed in the overview, heatmaps, and summary. Filter by title or date before copying or exporting results.

## Backups and sync

Books and reading data live in the current browser profile by default. Clearing site data or switching to a different domain can leave you without access to that library. Request [persistent storage](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist) in **Settings → Data** and keep a separate backup.

### Move a library to another device

1. In the library, choose **Export** for the whole library or select individual books and choose **Export selected books**.
2. In **Export books**, include **Book data**, **Reading progress**, and **Annotations** to bring the text, images, bookmarks, highlights, and notes. You can also include **Statistics**, **Reading goals**, **Audiobook** playback positions for [ttu-whispersync](https://github.com/Renji-XD/ttu-whispersync), and **Subtitles**. Choose **Export** to download the ZIP.
3. On the other device, choose **Import → Import Backup** and select the ZIP. Open a book and check its bookmark and notes before clearing the original library.

Collection names, membership, and shelf order are stored locally and aren't part of a book export.

### Use an external source

Configure Google Drive, OneDrive, or a folder on browsers that support filesystem access. Under **Settings → Data → Auto Import/Export**, choose **Down** to import when opening a book, **Up** to export changes periodically while reading, **All** for both directions, or **Off** for manual transfers.

The automatic reader sync covers progress, statistics, goals, audiobook positions, and subtitles. Include **Annotations** in a manual export to transfer highlights and notes.

**New Only** compares modification times, so keep device clocks aligned. **Overwrite** replaces destination data. Make a ZIP backup before switching sources or overwriting a library.

Custom cloud sources can encrypt their saved connection details with a password. Keep that password somewhere safe. The reader cannot recover it. If you let a password manager remember it, anyone able to use that saved login may be able to unlock the source. If you change OAuth clients, the new client may have access to a different set of files.

## Troubleshooting

| Symptom                                                        | What to try                                                                                                                              |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Search jumps near a passage or a footnote has no preview       | If Search shows **Older import**, back up your book and reimport the original file to rebuild its navigation data.                       |
| An EPUB has broken layout or unusually long clickable passages | In **Settings → Data → Epub Import Fixes**, try **Standard**, then **Extended** if needed. Reimport the EPUB after changing the setting. |
| A book uses unusual footnote links                             | Check **Footnote Target Regex** and **Footnote Backlink Regex** in **Settings → Data**. Preview support depends on the book's markup.    |
| A text file has unexpected chapters                            | TXT imports use the filename as the title, split long lines around punctuation, and create sections at roughly 10,000 characters.        |
| The book opens on the wrong page                               | Check the saved bookmark with `R` and review **Auto Bookmark** and **Custom Reading Point** in Reader settings.                          |

## Development

Use Node.js 24 and the pnpm version pinned in [package.json](package.json). Run commands from the repository root. The web app lives in [apps/web](apps/web) and uses Svelte 4. Keep the Svelte 4 compatibility limits in [Renovate](.github/renovate.json) in place.

```sh
pnpm install --frozen-lockfile
pnpm --dir apps/web exec svelte-kit sync
pnpm dev
```

Open the local URL printed by Vite. To run the checks used by [CI](.github/workflows/ci.yml) and preview the production build, use the following commands.

```sh
pnpm exec eslint .
pnpm --dir apps/web check
pnpm --dir apps/web test
pnpm build
pnpm --dir apps/web preview
```

Renovate can merge minor and patch updates after checks pass. Major upgrades and GitHub Actions changes require manual review and merge.

## Self-hosting

**Static hosting.** Run `pnpm build` after installing dependencies. Publish the contents of `apps/web/build` at the site root, including the generated `404.html` fallback. Use HTTPS for offline support outside localhost.

**Docker.** From the repository root, run `docker compose up --build` and open [localhost:9010](http://localhost:9010). To build and run the image directly on [localhost:8080](http://localhost:8080), use the following commands.

```sh
docker build -t toku-ebook-reader -f apps/web/Dockerfile .
docker run --name toku-ebook-reader -d -p 8080:80 toku-ebook-reader
```

### Optional cloud storage

Local reading and ZIP backups work without cloud credentials. For a hosted build, register each provider's OAuth redirect URL using your deployment's `/auth` route, for example `https://reader.example.com/auth`. Set the corresponding client IDs in `apps/web/.env.local` before building.

```dotenv
VITE_BASE_PATH=https://reader.example.com
VITE_STORAGE_ROOT_NAME=ttu-reader-data
VITE_GDRIVE_CLIENT_ID=
VITE_ONEDRIVE_CLIENT_ID=
```

`VITE_BASE_PATH` sets the public URL used in page metadata. Keep the storage root unchanged to reuse an existing TTU folder. See [env.ts](apps/web/src/lib/data/env.ts) for provider endpoints, scopes, and defaults. [Vite bundles exposed environment values into the browser app](https://vite.dev/guide/env-and-mode#env-variables), so keep private client secrets out of `VITE_*` variables.

## License

[BSD 3-Clause](LICENSE). Based on [ッツ Reader](https://github.com/ttu-ttu/ebook-reader).
