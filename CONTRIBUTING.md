Thank you for your interest in contributing to Convrtr! We welcome all kinds of contributions — bug reports, feature requests, documentation improvements, and code. Convrtr is a passion project, and every contribution helps make it that little bit better. Please read through the guidelines below to understand how to contribute effectively.

## How to contribute

### Reporting a bug

- **Spot something weird?** First, check if it’s already been reported in [Issues](https://github.com/stickerboy/convrtrjs/issues).
- **Not there?** [Open a new issue](https://github.com/stickerboy/convrtrjs/issues/new) and give it a clear title.
- **Tell us what happened** — what you expected to happen vs. what actually happened.
- **Include steps to reproduce** the bug, if you can. The more descriptive you can be, the better.
- **Screenshots or error messages?** Super helpful!
- **Mention your setup** — browser, OS, version, anything that might help us debug.

Thanks for helping us squash bugs and make Convrtr better!

### Reporting a security issue

- **Found a security bug?** Thank you for looking out for us!
- **Please don’t open a public issue.** Instead, submit an issue to our [security tracker](https://github.com/stickerboy/convrtrjs/security/advisories/new).
- Alternatively, you can email us privately at [security@convrtr.xyz]
- Include as much detail as you can — what you found, how to reproduce it, and why it’s a concern.
- We’ll review it quickly and get back to you as soon as possible.
- Responsible disclosure is appreciated — we’ll credit you if you'd like (or keep it anonymous).

For more information, please see our [Security section](https://github.com/stickerboy/convrtrjs/security/) on GitHub.
Thanks for helping keep Convrtr safe and secure!

### Suggesting a new feature, tool or enhancement

- **Got an idea?** Awesome — we’d love to hear it!
- Check the [Issues](https://github.com/stickerboy/convrtrjs/issues) tab to see if someone’s already suggested it.
- If not, [open a new issue](https://github.com/stickerboy/convrtrjs/issues/new) and give it a clear, descriptive title.
- Make sure to tag it as a feature request
- Tell us what the feature is, why it would be useful, and who it helps.
- Bonus points for sketches, mockups, or examples!

Thanks for helping shape the future of the project!

## Making your contribution

### Fork the repository
Click the **Fork** button at the top right of the GitHub page to create your own copy of the repository. Alternatively, you can click this link to go directly to the fork page: [https://github.com/stickerboy/convrtrjs/fork](https://github.com/stickerboy/convrtrjs/fork)  
You can optionally change the name and description, or leave it as is depending on what your goals are.

### Clone your fork
Use the following command to clone your forked repository to your local machine:

```bash
git clone https://github.com/your-username/your-fork.git
```
### Create a branch
Create a new branch for your changes:

```bash
git checkout -b my-feature
```

### Make your changes
Make your changes locally. Please follow the existing code style and add tests if applicable.

### Running it locally
You'll need [Node.js](https://nodejs.org/) 26, the version in `.nvmrc`, which the site is published with. Install the dependencies once:

```bash
npm install
```

Start the site at [http://localhost:8088](http://localhost:8088). It rebuilds when you save a template, script or Markdown file, and builds the search index too:

```bash
npm run serve
```

The styles are built separately from the site. After changing anything in `scss/`, or using a class in a template or script that the site hasn't used before, rebuild them:

```bash
npm run sass:prod
```

This writes `assets/css/main.css` and `assets/css/search.css`. Before it does, it works out which Bootstrap Icons and which Bootstrap utility and grid classes the site uses, as the stylesheet and icon font only include those. So if a new class such as `d-lg-none` or a new icon does nothing, rebuild the styles. (`npm run sass:dev` watches for changes and writes readable CSS to `assets/devcss/` instead, which isn't committed.)

Run the tests before you commit. They also fail if the styles or icon font are out of date, so if a test asks you to, run `npm run sass:prod` again:

```bash
npm test
```

The built styles are committed along with your changes, so include any of these that changed:
- `assets/css/main.css` and `assets/css/search.css`
- `assets/fonts/bootstrap-icons.woff2` and `scss/vendor/_bootstrap-icons.scss`
- `scss/abstracts/_utilities-used.scss`

The UI kit, at `/ui-kit/` on the local site, shows the palette, theme tokens and components in the light and dark themes side by side, a page for each, so it's a quick way to check a style change everywhere it's used. To add a page, add it to `_data/uiKit.js` and put its demo in `_includes/ui-kit/sections/`.

The site itself, in `_site/`, isn't committed. When changes reach `main`, GitHub runs the tests, builds the site and publishes it. It uses the committed styles rather than building them, which is why they need committing.

### Commit your changes

```bash
git add .
git commit -m "Describe your changes"
```

### Push to your fork

```bash
git push origin my-feature
```

### Open a pull request
Go to the original repository and open a Pull Request from your branch. Please describe your changes and link any related issues, it will be reviewed as soon as possible.

## Guidelines
- Be respectful and constructive.
- Write clear, concise commit messages.
- Update documentation as needed.
- If you’re fixing a bug, please include steps to reproduce it.

## Need help?
If you have any questions, feel free to [open an issue](https://github.com/stickerboy/convrtrjs/issues/new) on Github or [start a discussion](https://discord.gg/FhwjhdkTwD) on our Discord server.

Thank you for helping improve this project!