/** Native-pixel layout shared with targeted regression tests.
 * Keeps shield equipment and all detail rows inside their own panels. */
export const INVENTORY_LAYOUT = {
    equipment: {top: 82, bottom: 417},
    footer: {top: 428, bottom: 510},
    portrait: {x: 106, y: 131, width: 162, height: 188, heroCenterY: 223, heroMaxHeight: 164},
    shield: {x: 110, y: 330, width: 64, height: 66, labelY: 399},
    cloak: {x: 198, y: 330, width: 64, height: 66, labelY: 399},
    footerName: {y: 436, size: 18},
    footerDetail: {y: 467, size: 12},
    footerSpeed: {y: 486, size: 11},
} as const;
