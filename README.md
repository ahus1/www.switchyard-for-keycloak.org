# www.switchyard-for-keycloak.org

The landing page of [Switchyard for Keycloak](https://github.com/ahus1/switchyard-for-keycloak).

The page itself is static HTML, CSS and a little JavaScript in `public/`.
The logos, the fonts and the slide decks come from the Switchyard repository when the site is built, and Netlify publishes `public/`.

## Build and preview it locally

You need Node.js 22 or later and git.

```
npm install
npm run build
npm start
```

Then open <http://localhost:8080>.
The server sends no cache headers, so reload the page after each change to `public/`.

`npm run build` fetches the Switchyard repository's one commit into `.cache/`, only the files it needs.
It then copies the logos and fonts into `public/img` and `public/fonts`, builds the decks into `public/slides/` with each deck's Markdown next to them, and writes the page that lists them.
Git ignores all of these.

| Variable | Default | Effect |
| --- | --- | --- |
| `SWITCHYARD_REPO` | The GitHub repository | Where to clone from, for example `file:///path/to/checkout` to build from a local checkout |
| `SWITCHYARD_REF` | `main` | The branch, tag or commit to build from; pin a release tag to make the site reproducible |

A local checkout is read from its commits, so commit your changes there first.
The decks' footer shows the date and commit of the fetched ref.

## Content and licences

The text follows the pitch deck in the Switchyard repository (CC BY 4.0), and the decks keep their licence.
`public/llms.txt` summarizes Switchyard for language-model tools and links the docs and the decks' Markdown; it follows the pitch deck and the docs like the page, so a change to the deck's facts updates both.
The fonts Barlow, Barlow Condensed and JetBrains Mono are under the SIL Open Font License 1.1; their licence texts are copied to `public/fonts/` with them.
The build renders the social card `img/social-card.png` from the wide logo, and the page's `og:` tags point to the site's address.
The build also writes `/slides/third-party-notices.txt`, which lists the packages in the decks' bundles with their licences.
The logo is not a Keycloak logo; see the trademark terms in the Switchyard README.
