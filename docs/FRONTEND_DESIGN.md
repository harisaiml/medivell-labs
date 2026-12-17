# Medivell Labs frontend design

## Direction

Signal Noir gives the private workspace a founder-led, technical, and confident identity. The Oslo page reference informs composition and tone only; its colors, copy, logo, and illustrations are not reused.

## Color use

- Bright Snow `#FAFBFD` — primary page surface and readable content.
- Matte Black `#0A0A0A` — navigation, hero, and selected dark surfaces.
- Electric Red `#AA0003` — primary actions, current navigation, and small points of emphasis.
- Periwinkle `#BFB4DC` — secondary cards and restrained supporting detail.
- Vampire Blood `#810000` — deep gradient stop and hover state.

Use one restrained dark-to-red gradient on the dashboard hero and the sign-in brand panel. Keep other surfaces flat, mostly white, and easy to scan.

## Typography and composition

- Space Grotesk for headings and large figures.
- Inter for body copy, forms, and controls.
- JetBrains Mono for compact technical labels.
- Use editorial headings, generous spacing, rounded content groups, and a small number of floating metric callouts. Keep business data readable and avoid presenting the authenticated workspace like a marketing page.

## Interaction and accessibility

Navigation indicates its current route with both a visible style and `aria-current="page"`. Buttons give short hover and pressed feedback on capable devices; disabled controls stay still. Focus remains visible, controls retain their labels and form semantics, and reduced-motion preferences are respected. At tablet widths, navigation condenses to icons with accessible names; at narrow widths, labeled links remain horizontally available.
