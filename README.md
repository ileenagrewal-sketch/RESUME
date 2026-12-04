# Ileena Singh Grewal: online resume

A static, single-page resume website. No build step, no dependencies.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page content |
| `styles.css` | Styling (design tokens at the top; light/dark follow the device, with a toggle) |
| `script.js` | Theme toggle, scroll effects, active nav, certificate viewer |
| `DESIGN.md` | Colours, type, spacing and component rules |
| `vercel.json` | Optional Vercel settings (security headers, caching) |
| `assets/` | Resume PDFs and certificate images |

## Put it on GitHub

1. On github.com, click **New repository**. Name it, for example, `resume` (public or private both work with Vercel).
2. Click **uploading an existing file**, drag in everything from this folder (including the `assets` folder), and click **Commit changes**.
   Make sure `index.html` sits at the top level of the repository, not inside another folder.

## Deploy on Vercel

1. Sign in at vercel.com with your GitHub account.
2. Click **Add New → Project**, pick the `resume` repository, and click **Import**.
3. Leave **Framework Preset** as **Other**. Leave build and output settings empty.
4. Click **Deploy**. You get a link like `resume-yourname.vercel.app` in about a minute.

Every later commit to GitHub redeploys automatically.

## Custom address

In Vercel: **Project → Settings → Domains**. You can rename the free `.vercel.app` address there, or add a domain you own.

## Editing

- **Text:** open `index.html` and change the words between the tags. Edit it directly on GitHub with the pencil icon.
- **Colours:** change the values at the top of `styles.css` under `:root`.
- **Resume PDF:** replace `assets/Ileena_Singh_Grewal_Resume.pdf` with the new file, keeping the same name.
- **Phone number:** it is left off the website on purpose, because public pages are scraped by spammers. Add it in the Contact section of `index.html` if you want it shown.
