// The UI kit's pages (ui-kit.njk): its home at /ui-kit/, a page for each group listing its items, and a page for each
// item at /ui-kit/<group>/<item>/. An item shows its demo from _includes/ui-kit/sections/<id>.njk, or, when it lists
// sections, one file per section, each with its own heading, as Tool frame does. Add an item here and its section
// file, and it gets a page, a place in the sidebar panel and a link from its group's page.

const groups = [
    {
        id: "foundations",
        title: "Foundations",
        description: "The palette, theme tokens, type, buttons and form controls the site is built from, in the light and dark themes side by side.",
    },
    {
        id: "tools",
        title: "Tools",
        description: "What the tools are built from, in the light and dark themes side by side. The demos work, with the site's own scripts.",
    },
    {
        id: "site",
        title: "Site",
        description: "The parts every page shares, in the light and dark themes side by side.",
    },
    {
        id: "content",
        title: "Content",
        description: "What pages are filled with, from the changelog list to Markdown and the Settings page, in the light and dark themes side by side.",
    },
];

const items = [
    {
        id: "palette",
        title: "Palette",
        group: "foundations",
        description: "The brand teal, built with Bootstrap's tint-color and shade-color, and the neutrals used for surfaces. These are Sass variables, so they look the same in either theme.",
    },
    {
        id: "tokens",
        title: "Theme tokens",
        group: "foundations",
        description: "The roles components use. Each switches value with the theme, so use these rather than palette colours.",
    },
    {
        id: "typography",
        title: "Typography",
        group: "foundations",
        description: "Headings, body text and inline elements.",
    },
    {
        id: "buttons",
        title: "Buttons",
        group: "foundations",
        description: "Primary and secondary actions, utility buttons and the results toolbar.",
    },
    {
        id: "forms",
        title: "Forms",
        group: "foundations",
        description: "A tool's settings: fields with their label above, sometimes with a note on the right, a short field for a number, a stepper, dropdowns with Swap, switches and checks, and how a problem shows.",
    },
    {
        id: "tool-frame",
        title: "Tool frame",
        group: "tools",
        description: "What every text tool sits in (macros/tool-frame.njk), in its three layouts. These work: type, press the buttons, try Live typing and Move to input.",
        sections: [
            {
                id: "input-result",
                title: "Input and result",
                description: "With a field and two actions, as Rail fence cipher has. A line above the result says what made it. Settings and actions sit in a column beside the input once the frame is wide enough, and stack above and below it when it isn't.",
            },
            {
                id: "output-tabs",
                title: "Output tabs",
                description: "One result in several formats, as Hex shift gives it. Move to input takes the tab the tool says, whichever is showing.",
            },
            {
                id: "result-list",
                title: "List of results",
                description: "Several results at once, as Hash algorithms gives them: in groups, each row with its own copy button. The options sit in a bar above the input.",
            },
        ],
    },
    {
        id: "input-boxes",
        title: "Input boxes",
        group: "tools",
        description: "For a tool that takes more than one text: a set of boxes with Swap between them, as on Interleave, or a list that boxes can be added to and removed from, as on Merge Base64. Each box has its own label and count. The tool frame builds them from its inputs and inputList options, and ui/input-list.js runs them.",
    },
    {
        id: "results",
        title: "Results",
        group: "tools",
        description: "What tools show besides a plain result: folds, the More about this tool fold, and the figures and sortable tables of the frequency tools. Folds slide open where the browser can animate them.",
    },
    {
        id: "file-tools",
        title: "File tools",
        group: "tools",
        description: "The drop zone a file tool starts with, and what File check shows: a verdict per file, its header's bytes, and a fold per file when there are several.",
    },
    {
        id: "glyph-keyboards",
        title: "Glyph keyboards",
        group: "tools",
        description: "What Pigpen, Covenant and Forerunner sit in: type letters or tap glyphs, and the glyphs are drawn as you go. This one works, with the first 13 Pigpen glyphs.",
    },
    {
        id: "sidebar-demo",
        // Its URL, where it differs from its id: the id can't be "sidebar", as the page's own sidebar has that id
        slug: "sidebar",
        title: "Sidebar",
        group: "site",
        description: "The category rail and the panel of tools, as on a Caesar cipher page. With the panel open it shows the current category; with it closed, the bar on the rail marks the current category.",
    },
    {
        id: "navigation",
        title: "Navigation",
        group: "site",
        description: "Breadcrumbs, the changelog's pagination, the list groups on the search and sitemap pages, and the footer's version link.",
    },
    {
        id: "badges",
        title: "Chips and badges",
        group: "site",
        description: "Filter chips, changelog labels, search result tags and counts.",
    },
    {
        id: "feedback",
        title: "Feedback",
        group: "site",
        description: "Toasts, for copies, saves and problems.",
    },
    {
        id: "changelog-list",
        title: "Changelog list",
        group: "content",
        description: "The changelog's rows: the whole row opens the release, so it shades on hover and press and shows the focus outline, and the version and tags fade their underline in. Then the tags page's rows.",
    },
    {
        id: "prose",
        title: "Prose",
        group: "content",
        description: "Markdown pages, such as changelog entries, the privacy policy and the licence: code chips, quotes, lists and the plain fold.",
    },
    {
        id: "tables",
        title: "Tables",
        group: "content",
        description: "Tables in Markdown pages, such as a changelog entry's package updates: only as wide as they need, with a quiet header. A version change reads From → To, with the new version in bold.",
    },
    {
        id: "settings-rows",
        title: "Settings rows",
        group: "content",
        description: "A setting with what it does on the left and its control on the right, under it on narrow screens: a switch, or a row of segments to choose one from. Then the What's saved fold, which the Privacy page shares.",
    },
];

/**
 * A page's step in the breadcrumb trail: a copy of only what the trail shows, so pages don't hold one another.
 *
 * @param {{id: string, slug?: string, url: string}} page - A kit page.
 * @returns {{id: string, url: string}} The name its URL ends in, which the trail shows as the site's other breadcrumbs
 *     do, and its URL.
 */
const crumb = ({ id, slug, url }) => ({ id: slug ?? id, url });

/**
 * Builds the UI kit's pages from its groups and items: each gets its URL, its breadcrumb trail and the title its page
 * shows, and each item its sections, which is itself when it lists none.
 *
 * @returns {{groups: object[], items: object[], pages: object[]}} The groups, each with its items; every item; and
 *     every page in the order they're built, the home first.
 */
export default function () {
    const home = { kind: "home", id: "ui-kit", title: "UI kit", pageTitle: "UI kit", url: "/ui-kit/",
        description: "The palette, theme tokens and components the site is built from, in the light and dark themes side by side, a page for each." };
    home.trail = [crumb(home)];

    const builtItems = items.map((item) => ({
        ...item,
        kind: "item",
        pageTitle: `UI kit: ${item.title}`,
        url: `/ui-kit/${item.group}/${item.slug ?? item.id}/`,
        // An item with no sections of its own is shown as one, without a heading, as its page already has one
        sections: item.sections ?? [{ id: item.id, title: item.title, untitled: true }],
    }));

    const builtGroups = groups.map((group) => {
        const built = { ...group, kind: "group", pageTitle: `UI kit: ${group.title}`, url: `/ui-kit/${group.id}/` };
        built.trail = [crumb(home), crumb(built)];
        built.items = builtItems.filter((item) => item.group === group.id);
        for (const item of built.items) {
            item.trail = [...built.trail, crumb(item)];
        }
        return built;
    });

    return { groups: builtGroups, items: builtItems, pages: [home, ...builtGroups, ...builtItems] };
}
