import { z } from 'zod';
import {
  MAX_HOUSE_TITLE_LENGTH,
  MAX_ITEMS_PER_WISH,
  MAX_OWNER_NAME_LENGTH,
  MAX_SENDER_NAME_LENGTH,
  MAX_WISH_MESSAGE_LENGTH,
  MIN_FORM_FILL_MS,
  MIN_ITEMS_PER_WISH,
  MIN_WISH_MESSAGE_LENGTH,
} from '@/lib/constants';
import {
  containsBlockedUrl,
  normalizeOwnerCode,
  sanitizePlainText,
} from '@/lib/security';
import { ALL_CARD_TEMPLATE_IDS } from '@/lib/card-templates';
import { TET_ITEM_IDS, TET_ITEM_MAP } from '@/lib/tet-items';

const FUTURE_SKEW_TOLERANCE_MS = 5000;

const houseThemeSchema = z.enum(['bac', 'nam', 'xua']);
const cardTemplateSchema = z.enum(ALL_CARD_TEMPLATE_IDS);

export const createHouseSchema = z.object({
  ownerName: z
    .string()
    .transform(sanitizePlainText)
    .refine((val) => val.length >= 1, {
      message: 'Vui lòng nhập tên gia chủ.',
    })
    .refine((val) => val.length <= MAX_OWNER_NAME_LENGTH, {
      message: `Tên gia chủ tối đa ${MAX_OWNER_NAME_LENGTH} ký tự.`,
    })
    .refine((val) => !containsBlockedUrl(val), {
      message: 'Tên gia chủ không được chứa đường dẫn hoặc tên miền.',
    }),
  title: z
    .string()
    .transform(sanitizePlainText)
    .refine((val) => val.length <= MAX_HOUSE_TITLE_LENGTH, {
      message: `Tiêu đề tối đa ${MAX_HOUSE_TITLE_LENGTH} ký tự.`,
    })
    .refine((val) => !containsBlockedUrl(val), {
      message: 'Tiêu đề không được chứa đường dẫn hoặc tên miền.',
    })
    .optional(),
  theme: houseThemeSchema,
  lockUntilGiaoThua: z.boolean().optional().transform(() => true),
});

export const updateHouseSchema = z
  .object({
    title: z
      .string()
      .transform(sanitizePlainText)
      .refine((val) => val.length <= MAX_HOUSE_TITLE_LENGTH, {
        message: `Tiêu đề tối đa ${MAX_HOUSE_TITLE_LENGTH} ký tự.`,
      })
      .refine((val) => !containsBlockedUrl(val), {
        message: 'Tiêu đề không được chứa đường dẫn hoặc tên miền.',
      })
      .optional(),
    theme: houseThemeSchema.optional(),
    isAcceptingWishes: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.theme !== undefined ||
      data.isAcceptingWishes !== undefined,
    {
      message: 'Cần ít nhất một trường để cập nhật.',
    }
  );

export const verifyOwnerCodeSchema = z.object({
  ownerCode: z
    .string()
    .trim()
    .min(8, { message: 'Mã quản lý không hợp lệ.' })
    .max(32, { message: 'Mã quản lý không hợp lệ.' })
    .refine((val) => normalizeOwnerCode(val).length >= 8, {
      message: 'Mã quản lý không hợp lệ.',
    }),
});

export const createWishSchema = z
  .object({
    senderName: z
      .string()
      .transform(sanitizePlainText)
      .refine((val) => val.length <= MAX_SENDER_NAME_LENGTH, {
        message: `Tên người gửi tối đa ${MAX_SENDER_NAME_LENGTH} ký tự.`,
      })
      .refine((val) => !containsBlockedUrl(val), {
        message: 'Tên người gửi không được chứa đường dẫn hoặc tên miền.',
      }),
    isAnonymous: z.boolean().default(false),
    itemTypes: z
      .array(z.enum(TET_ITEM_IDS))
      .min(MIN_ITEMS_PER_WISH, {
        message: `Vui lòng chọn ít nhất ${MIN_ITEMS_PER_WISH} vật phẩm Tết.`,
      })
      .max(MAX_ITEMS_PER_WISH, {
        message: `Mỗi lời chúc chọn tối đa ${MAX_ITEMS_PER_WISH} vật phẩm Tết.`,
      })
      .refine(
        (items) => {
          const seenFixed = new Set<string>();
          for (const id of items) {
            if (TET_ITEM_MAP[id]?.isFixedUnique) {
              if (seenFixed.has(id)) {
                return false;
              }
              seenFixed.add(id);
            }
          }
          return true;
        },
        {
          message:
            'Không thể chọn trùng món đồ cố định trong cùng một lời chúc.',
        }
      ),
    cardTemplate: cardTemplateSchema,
    message: z
      .string()
      .transform(sanitizePlainText)
      .refine((val) => val.length >= MIN_WISH_MESSAGE_LENGTH, {
        message: `Lời chúc cần ít nhất ${MIN_WISH_MESSAGE_LENGTH} ký tự.`,
      })
      .refine((val) => val.length <= MAX_WISH_MESSAGE_LENGTH, {
        message: `Lời chúc tối đa ${MAX_WISH_MESSAGE_LENGTH} ký tự.`,
      })
      .refine((val) => !containsBlockedUrl(val), {
        message: 'Lời chúc không được chứa đường dẫn hoặc tên miền.',
      }),
    isPublic: z.boolean().default(false),
    honeypot: z
      .string()
      .refine((val) => val === '', {
        message: 'Yêu cầu không hợp lệ.',
      })
      .optional(),
    formLoadedAt: z
      .number()
      .refine((val) => Number.isFinite(val), {
        message: 'Thời gian gửi không hợp lệ.',
      })
      .refine(
        (val) => {
          const now = Date.now();
          return now - val >= MIN_FORM_FILL_MS && val - now <= FUTURE_SKEW_TOLERANCE_MS;
        },
        {
          message: 'Bạn gửi lời chúc quá nhanh, vui lòng thử lại sau giây lát.',
        }
      ),
  })
  .superRefine((data, ctx) => {
    if (!data.isAnonymous && data.senderName.length < 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['senderName'],
        message: 'Vui lòng nhập tên người gửi hoặc chọn ẩn danh.',
      });
    }
  });

export type CreateHouseInput = z.infer<typeof createHouseSchema>;
export type UpdateHouseInput = z.infer<typeof updateHouseSchema>;
export type VerifyOwnerCodeInput = z.infer<typeof verifyOwnerCodeSchema>;
export type CreateWishInput = z.infer<typeof createWishSchema>;
