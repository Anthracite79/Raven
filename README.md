<p align="center"><img src="brand/icon.png" width="128" alt="Raven icon"></p>

<h1 align="center">Raven</h1>
<p align="center"><b>Send newsletters from your Mac, with no monthly bill.</b></p>
<p align="center">Free · Open source (MIT) · macOS</p>

<p align="center"><img src="brand/screenshot.png" width="760" alt="Screenshot"></p>

Raven is a desktop newsletter sender: the parts of Mailchimp a small sender actually uses, running on your Mac and delivering through an email account you already have. Your contacts live in a local database, and the app never phones home.

## Who it's for

- **Bands, venues and promoters** with a few hundred to a few thousand fans to tell about the next show.
- **Small businesses, clubs and charities** that send a monthly update and are tired of paying per contact.
- **Freelancers and creators** who want a mailing list without handing it to a platform.

## What it does

- **Contacts and audiences.** Import from CSV, add custom fields and tags, build segments, and spot duplicates (it knows Gmail ignores dots and `+tags`).
- **Campaign editor.** A block editor for headings, text, images, buttons and dividers, plus templates you can reuse.
- **Preflight checks** before you send: missing alt text, images Gmail will block, messages big enough to get clipped, broken unsubscribe links.
- **Sending through your own SMTP.** Gmail, Outlook, Fastmail or any provider, with throttling, one-click unsubscribe headers and a suppression list.
- **Sign-up forms and analytics.** A drop-in PHP sign-up form for your website, and open and click tracking if you host the small tracking script.

## Why it's free

Mailing-list services charge every month, and the bill grows with your list. That's a tax on the people you are trying to reach. A newsletter is just email. Your computer can send it, and your mailbox provider already delivers it. Raven is free because there is no server of ours in the middle: no hosting, no per-contact cost, nothing to charge for. Your list stays on your machine, where nobody can raise the price on it.

## Run

```bash
npm install
npm start          # run in development
npm test
npm run dist       # build the .app and .dmg (Apple Silicon)
```

## Licence

MIT. Use it, change it, sell it, ship it. See [LICENSE](LICENSE).
