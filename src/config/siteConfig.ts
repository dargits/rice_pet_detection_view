/**
 * Site Visibility Configuration
 * Toggle IS_SITE_HIDDEN (or set VITE_SITE_HIDDEN=false) to restore the website.
 */

const rawEnvHidden =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_SITE_HIDDEN
    : undefined;

/**
 * Set to `true` to temporarily hide the website and show the maintenance screen.
 * Change to `false` when you want to reopen the website.
 */
export const IS_SITE_HIDDEN: boolean =
  rawEnvHidden === 'true'
    ? true
    : rawEnvHidden === 'false'
      ? false
      : true;

export const SITE_HIDDEN_MESSAGE = {
  badge: 'Tạm ngưng hoạt động',
  title: 'Trang web hiện đang tạm ẩn',
  description:
    'Hệ thống RicePest AI đang được tạm đóng để bảo trì và cập nhật dữ liệu. Vui lòng quay lại sau.',
};
