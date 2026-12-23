# Convrtr
For everlost and Grollow!

[![GitHub latest release](https://img.shields.io/github/package-json/v/stickerboy/convrtrjs?style=for-the-badge&logo=github&labelColor=156052&label=Latest%20version&color=f8f9fa)](https://github.com/stickerboy/convrtrjs/releases/latest) &nbsp; [![GitHub commit activity](https://img.shields.io/github/commit-activity/t/stickerboy/convrtrjs?style=for-the-badge&logo=github&labelColor=0f735f&label=Commits&color=f8f9fa)](https://github.com/stickerboy/convrtrjs/commits) &nbsp; [![GitHub last updated](https://img.shields.io/github/release-date/stickerboy/convrtrjs?style=for-the-badge&logo=github&labelColor=12816a&label=Last%20updated&color=f8f9fa)](https://github.com/stickerboy/convrtrjs/releases/) &nbsp; [![Visit convrtr website](https://img.shields.io/badge/visit%20website-20B2AA?style=for-the-badge&logo=data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAA7EAAAOxAGVKw4bAAACPElEQVRYhe2WP0hVURzHP1zF4SENEhLlEOEQISINDQ8TEWl6REg0OkhEkzSEhIPQ9IamxganwIYGEXFweDQ8qKHCKaJBRUIiXqEWEfqo13DO4f7e7517vef6xAa/cOGe+/t+f//OPX/gFCeMjjb4OAMsAAVgA9hvg88g3AAa9vkFDIaIoxwBtea6eC8Au8cQMxUV4g5sHUeANHRh2u4SeBHqIEp415xigm0Q03aHagZNMJ4Af4BRj+0BcfUNYMh+n7WaW0cNflc43wZ6lf2lsO8BncCIDe5WxdUsgXT7I2AcqNNcYVnYI+CLsK1aW1VptoG+Q+K14AqwoxytA+cE55Kyz9nvw8BvZVvDbFiZ0AtsKgdfgX7Fm1ScMWG7STwN7lnGTJEXriUF4I0S/iSeR9m6Z4JTB7qVzynlpwE85ZD2zyvBvqpM4oPgvU3gzHqSmJQEnc03Ne6ied4dejD/icNrDycCLni+p27VncASzRnXMQeORElxbnt8zdFa/UxacIdu4D2t/8E1wSkr+3nl474n+DwB50Qf8Fk5qAGXrV2u9XWlnaB1BVQw0xmEIUzl0tFj60iu8+dK90ppPmL+mVwoEVfzCTM9RRXgntIMEJ+QNcyGJRF8XE9jKnY3nYcqgQGPZgqzhNtyIkbARTFeFMG/469IazIHysKpiQRWAvWpQf9m4PcDZ8W4Kt6z6FMTyIJhNfbtgLkS8N0HfOMf9gE4AN4F6pPGQSgAd4BHR3Hy3yHtRpyHF6o/OfwDwuG+ez3t3lkAAAAASUVORK5CYII=&color=f8f9fa)](https://www.convrtr.xyz)  

![The Convrtrs page, converting text into every format at once](https://www.convrtr.xyz/assets/img/convrtr.png)  

## About the project

Convrtr started out as a few PHP scripts during the Halo ARG days (around the launch of Halo 4). There were a lot of long nights back then, with ciphers and encoded messages turning up faster than we could decode them. The scripts weren't pretty, but they were quick, and they were always there when the next piece dropped.

When [Everlost](https://web.archive.org/web/20130208054819/everlost.nl/convert.php) vanished without warning, those scripts were pulled together into a small site to fill the gap, with a nod to [Paul Schou's Xlate](http://paulschou.com/tools/xlate/), the decoder everyone used back then (sadly long gone, even from the archives).

Since then it's been rewritten in JavaScript, moved to GitHub, and rebuilt more than once along the way. It now runs on [Eleventy](https://www.11ty.dev/) with Nunjucks templates, Bootstrap and Pagefind, and every tool works right in your browser, offline too, so it's ready wherever you happen to be decoding.

Today there's a whole range of tools on offer: converting text between binary, hex, Base64, Morse and more, classic ciphers like Caesar and Vigenère, hex and file tools, Halo's Covenant and Forerunner glyphs, a periodic table, and the ONI tools. We're always looking to add cool new things, so if there's something you'd find useful, let us know.


### Convrtr is powered by
[![Eleventy](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fstickerboy%2Fconvrtrjs%2Frefs%2Fheads%2Fmain%2Fpackage.json&query=%24.dependencies%5B'%4011ty%2Feleventy'%5D&style=for-the-badge&logo=eleventy&label=11ty&color=f8f9fa
)](https://github.com/11ty/eleventy) &nbsp; [![Bootstrap](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fstickerboy%2Fconvrtrjs%2Frefs%2Fheads%2Fmain%2Fpackage.json&query=%24.dependencies%5B'bootstrap-scss'%5D&style=for-the-badge&logo=bootstrap&logoColor=white&label=Bootstrap&labelColor=712cf9&color=f8f9fa
)](https://github.com/twbs/bootstrap) &nbsp; [![Pagefind](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fstickerboy%2Fconvrtrjs%2Frefs%2Fheads%2Fmain%2Fpackage.json&query=%24.dependencies%5B'pagefind'%5D&style=for-the-badge&label=Pagefind&labelColor=6c757d&color=f8f9fa)](https://github.com/pagefind/pagefind) 

## Contributing

We welcome all kinds of contributions — bug reports, feature requests, documentation improvements, and code. Feel free to check out our [contributing](/CONTRIBUTING.md) section for more information.

## Join the discussions

If you enjoy puzzle solving, data-driven puzzles, ARGs, or coding/web development in general, join our [Discord server](https://discord.gg/FhwjhdkTwD). It's the best place to suggest a new tool (or an idea for one), share what you're working on, or let us know if something isn't working. If you'd rather keep things on GitHub, you can [open an issue](https://github.com/stickerboy/convrtrjs/issues) instead.

## License

Convrtr is licensed under [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License](http://creativecommons.org/licenses/by-nc-sa/4.0/).
