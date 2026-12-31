# Runtime dependency licenses

Checked from each package `LICENSE` file or `package.json` license field after install.

| Package | Version | License | Allowed |
| --- | --- | --- | --- |
| react | 19.2.3 | MIT | Yes |
| react-dom | 19.2.3 | MIT | Yes |
| dexie | 4.2.1 | Apache-2.0 | Yes |
| pdf-lib | 1.17.1 | MIT | Yes |
| @pdf-lib/fontkit | 1.1.1 | MIT | Yes |
| @tanstack/react-virtual | 3.13.18 | MIT | Yes |
| @fontsource/dm-sans | 5.2.8 | OFL-1.1 | Font files only, permitted by the architecture amendment |
| @fontsource/ibm-plex-sans-arabic | 5.2.7 | OFL-1.1 | Font files only, permitted by the architecture amendment |

No AGPL, SSPL, ELv2, or GPL runtime dependency is included. The PDF TTF in `public/fonts/` is a format conversion of the OFL IBM Plex Sans Arabic file shipped by `@fontsource/ibm-plex-sans-arabic`.
