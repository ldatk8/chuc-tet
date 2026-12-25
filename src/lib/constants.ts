export const DEFAULT_GIAO_THUA_ISO = '2027-02-06T00:00:00+07:00';
export const DEFAULT_GIAO_THUA_DATE = new Date(DEFAULT_GIAO_THUA_ISO);

export const OWNER_COOKIE_NAME = 'tet_house_owner';
export const OWNER_COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 90; // 90 days
export const MAX_OWNED_SLUGS_IN_COOKIE = 30;

export const FAMILY_SLOTS_COUNT = 4; // 0..3
export const TABLE_SLOTS_COUNT = 6; // 4..9
export const SHELF_SLOTS_COUNT = 5; // 10..14
export const WALL_SLOTS_COUNT = 5; // 15..19
export const INTERIOR_SLOTS_COUNT =
  FAMILY_SLOTS_COUNT +
  TABLE_SLOTS_COUNT +
  SHELF_SLOTS_COUNT +
  WALL_SLOTS_COUNT; // 20 (0..19)
export const TREE_SLOTS_COUNT = 16; // 20..35 (tree branch & overflow ornaments)
export const SLOTS_PER_PAGE = INTERIOR_SLOTS_COUNT + TREE_SLOTS_COUNT; // 36

export const MIN_ITEMS_PER_WISH = 1;
export const MAX_ITEMS_PER_WISH = 2;

export const COZY_THRESHOLDS = {
  LEVEL_1: 4,
  LEVEL_2: 10,
  LEVEL_3: 18,
} as const;

export const MIN_FORM_FILL_MS = 2000;
export const MAX_WISH_MESSAGE_LENGTH = 500;
export const MIN_WISH_MESSAGE_LENGTH = 2;
export const MAX_SENDER_NAME_LENGTH = 40;
export const MAX_OWNER_NAME_LENGTH = 36;
export const MAX_HOUSE_TITLE_LENGTH = 70;
export const ANONYMOUS_SENDER_LABEL = 'Người chúc ẩn danh';
