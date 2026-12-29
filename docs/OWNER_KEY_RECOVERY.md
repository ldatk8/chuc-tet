# Cơ chế Khôi phục Mã Chủ Nhà (Chỉ dành cho Admin DB)

Tài liệu này mô tả cách thiết lập và sử dụng cơ chế khôi phục / cấp lại **Mã bí mật chủ nhà** (`TET-XXXX-XXXX-XXXX`) mà **duy nhất bạn** (người giữ Private Key offline + quyền kết nối MongoDB) có thể thực hiện.

## Nguyên lý bảo mật

1. **Không có bất kỳ trang admin hay API web nào trên Internet** → không có bề mặt tấn công (không thể brute-force, không thể bypass auth trên web).
2. **Mã hóa bất đối xứng (X25519 + HKDF-SHA256 + AES-256-GCM)**:
   - Server (Next.js / Vercel) **chỉ có Public Key** (`OWNER_RECOVERY_PUBLIC_KEY`) để mã hóa `ownerCode` khi tạo nhà (và tự động bổ sung khi chủ nhà cũ đăng nhập lại bằng mã) rồi lưu vào trường `ownerCodeRecovery` (có `select: false` trên Mongoose schema).
   - **Private Key** (`owner-recovery-private.pem`, khuyến nghị mã hóa thêm bằng passphrase) chỉ nằm trên máy của bạn và đã được chặn bởi `.gitignore`.
   - Ngay cả khi kẻ tấn công chiếm được **cả Vercel lẫn MongoDB Atlas**, chúng vẫn **không thể giải mã** bất kỳ mã chủ nhà nào vì không có Private Key của bạn.
3. **Chống tráo đổi bản mã trong DB (AAD gắn theo `slug`)**:
   - AES-GCM gắn `slug` của nhà vào AAD (`chuc-tet:owner-code-recovery:v1:<slug>`), nên không ai có thể chép `ownerCodeRecovery` từ nhà này sang nhà khác để lừa giải mã.
4. **Thu hồi phiên đăng nhập cũ theo từng nhà (`ownerCodeVersion`)**:
   - Khi dùng lệnh `reset` để cấp mã mới (cho nhà cũ hoặc khi mã bị lộ), `ownerCodeVersion` tăng lên, làm mất hiệu lực các cookie chủ nhà cũ của riêng nhà đó mà không ảnh hưởng các nhà khác.

---

## Bước 1: Khởi tạo cặp khóa (chỉ làm 1 lần duy nhất)

```bash
npm run admin:key -- init
```

- Lệnh sẽ tạo file `owner-recovery-private.pem` ngay trên máy bạn (có hỏi đặt passphrase để khóa file PEM — khuyến nghị nên đặt).
- Copy dòng `OWNER_RECOVERY_PUBLIC_KEY=...` in ra màn hình:
  1. Dán vào `.env.local` (máy local).
  2. Dán vào **Vercel Project Settings → Environment Variables** (`Production` và `Preview`), sau đó **Redeploy**.
- **Sao lưu** file `owner-recovery-private.pem` (và passphrase) vào trình quản lý mật khẩu (Bitwarden / 1Password / USB mã hóa). **Tuyệt đối không upload lên Vercel hay commit lên Git.**

Kiểm tra cặp khóa khớp nhau 100%:

```bash
npm run admin:key -- check
```

---

## Bước 2: Thao tác khi có người báo mất mã chủ nhà

### 1. Tìm nhà trong MongoDB (read-only)

Nếu họ chỉ nhớ tên hoặc tiêu đề nhà (không nhớ `slug`):

```bash
npm run admin:key -- find --query "Tên chủ nhà hoặc tiêu đề"
```

Hoặc xem 15 nhà mới tạo nhất:

```bash
npm run admin:key -- find --latest 15
```

> Nếu muốn chỉ định file chứa `MONGODB_URI` khác `.env.local` (ví dụ `atlas-credentials.env`), thêm `--env-file atlas-credentials.env` (hoặc `--uri "mongodb+srv://..."`).

### 2. Khôi phục ĐÚNG mã gốc (không đổi mã, không làm out phiên đăng nhập)

Áp dụng cho tất cả nhà tạo sau khi đã cấu hình `OWNER_RECOVERY_PUBLIC_KEY` (hoặc nhà cũ đã từng đăng nhập bằng mã sau khi bật):

```bash
npm run admin:key -- recover --slug <slug-cua-nha>
```

Lệnh sẽ:
- Đọc `ownerCodeRecovery` từ MongoDB (hoàn toàn read-only).
- Giải mã bằng `owner-recovery-private.pem` trên máy bạn.
- Tự đối chiếu với `ownerCodeHash` (`scrypt`) trong DB để chắc chắn mã hoạt động 100%.

### 3. Giải mã offline từ MongoDB Atlas UI / Compass (không cần nối DB qua CLI)

Nếu bạn đang mở sẵn MongoDB Atlas trên trình duyệt và thấy trường `ownerCodeRecovery` của document:

```bash
npm run admin:key -- decrypt --slug <slug-cua-nha> --payload "<giá-trị-ownerCodeRecovery>"
```

### 4. Cấp mã mới trực tiếp trên MongoDB (nhà cũ trước khi bật recovery, hoặc mã bị lộ)

```bash
npm run admin:key -- reset --slug <slug-cua-nha>
```

Mặc định lệnh `reset` sẽ:
- Sinh mã `TET-XXXX-XXXX-XXXX` mới ngẫu nhiên (hoặc truyền `--code TET-....` nếu muốn tự đặt).
- Cập nhật `ownerCodeHash`, mã hóa `ownerCodeRecovery` mới, và tăng `ownerCodeVersion` để **đăng xuất các thiết bị cũ** (thêm `--keep-sessions` nếu muốn giữ phiên cũ).
- Đặt `ownerCodeLookup` an toàn để cả đăng nhập tại `/` lẫn `/nha/<slug>` hoạt động ngay mà không sợ lệch `AUTH_SECRET` giữa máy local và Vercel.
- Yêu cầu bạn nhập lại đúng `slug` để xác nhận trước khi ghi DB (thêm `--yes` nếu muốn bỏ bước hỏi).
- Nếu cần gỡ luôn tài khoản Google đang liên kết với nhà đó, thêm `--unlink-google`.
