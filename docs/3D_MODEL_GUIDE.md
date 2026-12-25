# Hướng dẫn thay thế mô hình 3D `.glb` cho "Nhà Tết Sum Vầy"

Dự án đã tích hợp sẵn **20 mô hình Tết 3D procedural** (low-poly / đất sét PBR) cùng cơ chế **tự động nạp file `.glb`** thông qua `useGLTF` (có `ErrorBoundary` + `Suspense` tự động quay về mô hình mặc định nếu chưa có file `.glb` hoặc tải lỗi).

---

## 1. Vì sao dùng `.glb` thay vì video Veo (`.mp4`)?

| Tiêu chí | Mô hình 3D `.glb` (glTF Binary) | Video AI `.mp4` (Veo / Sora) |
| --- | --- | --- |
| Tương tác góc nhìn | Xoay 360°, phóng to/thu nhỏ mượt mà theo camera thật | Chỉ là khung hình 2D cố định, không thể xoay hay đặt đúng vị trí slot |
| Nhấp chọn từng lời chúc | Raycasting chính xác tới từng món đồ trên bàn, tủ, tường, cây | Không biết tọa độ 3D của vật thể khi có nhiều người cùng gửi lời chúc |
| Dung lượng & hiệu năng | Rất nhẹ (`50KB – 350KB` sau nén), tải nhanh trên di động | Nặng (`5MB – 25MB`), không ghép động được các tổ hợp lời chúc ngẫu nhiên |
| Ánh sáng & bóng đổ | Phản ứng thật với ánh đèn ấm, pháo hoa và 4 cấp độ Cozy Level | Ánh sáng bị đóng cứng trong video |

---

## 2. Quy trình Image-to-3D (AI -> Blender -> Web)

1. **Tạo ảnh tham chiếu sạch**: Chụp hoặc tạo 1 ảnh nền trơn (ví dụ mâm ngũ quả bưởi đỏ, bánh chưng, mèo thần tài) rõ mặt trước, ánh sáng đều, ít bóng đổ gắt.
2. **Chuyển ảnh sang 3D**: Tải ảnh lên một trong các công cụ sau để xuất file `.glb`:
   - **Tripo3D** (`tripo3d.ai`) — nhanh, giữ phom đất sét/stylized rất tốt.
   - **Meshy.ai** (`meshy.ai`) — hỗ trợ retopology sạch và PBR texture đẹp.
   - **Hunyuan3D** — mã nguồn mở, chi tiết tốt cho đồ thủ công truyền thống.
3. **Tinh chỉnh nhanh trong Blender**:
   - Xóa mặt thừa / sàn nền dính kèm.
   - Giảm lưới (`Decimate` hoặc `Remesh` khoảng `2.000 – 8.000 triangles` cho mỗi vật phẩm).
   - Kiểm tra **Roughness / Metallic** ở mức ấm áp (matte clay: `Roughness ~ 0.45–0.75`).
   - Áp dụng **Apply All Transforms (`Ctrl + A -> All Transforms`)** trước khi xuất `.glb`.

---

## 3. Quy ước tỉ lệ & Tâm xoay (Pivot / Origin)

- **Hệ đơn vị**: `1 unit = 1 mét` (giống chuẩn Three.js / React Three Fiber).
- **Hướng mặt trước**: Hướng về trục **`+Z`** để khi đặt lên slot, mặt chính của vật phẩm tự động quay về phía bàn trà hoặc người xem.
- **Kích thước tham khảo**:
  - `family` (nhân vật gia đình): cao `~1.0 – 1.2m` (ngồi ghế trường kỷ mặt đệm `y = 0.41m`).
  - `table` (bánh chưng, bánh tét, ấm trà, dưa hấu, hộp mứt): rộng `~0.35 – 0.48m`.
  - `shelf` (mâm ngũ quả, bình hoa, thỏi vàng, mèo thần tài): rộng `~0.45 – 0.72m`.
  - `wall` (câu đối, lồng đèn, pháo, quạt): dày `<= 0.25m`, áp sát tường.
  - `tree` (bao lì xì, đèn Hội An): cao `~0.28 – 0.38m`.
- **Vị trí Pivot / Origin cực kỳ quan trọng**:
  - Nhóm **`table`**, **`shelf`**, **`family`**: Đặt Origin tại **đáy giữa (bottom center)** để vật phẩm đặt khít lên mặt bàn (`y = 0.62`), mặt tủ (`y = 1.12`) hoặc sàn nhà (`y = 0`) mà không bị lơ lửng hay lún.
  - Nhóm **`tree`**, **`wall`**: Đặt Origin tại **điểm treo phía trên / tâm giữa mặt sau (top hook / back center)** để đung đưa tự nhiên trên cành đào/mai và áp sát mặt tường.

---

## 4. Nén tối ưu file `.glb`

Trước khi đưa vào dự án, chạy lệnh sau để nén mesh + texture xuống gọn nhẹ (Windows PowerShell nhớ dùng `npx.cmd`):

```powershell
npx.cmd @gltf-transform/cli optimize input.glb output.glb
```

Mục tiêu dung lượng lý tưởng: **`< 300KB` / vật phẩm**, tổng texture độ phân giải **`512px – 1024px`**.

---

## 5. Đặt file và kích hoạt trong mã nguồn

1. Đặt file `.glb` đã nén vào thư mục `public/models/` (ví dụ: `public/models/mam-ngu-qua-bac.glb`).
2. Mở file `src/lib/tet-items.ts`, tìm đúng `id` của vật phẩm và thêm trường `glbPath`:

```ts
{
  id: 'mam-ngu-qua-bac',
  name: 'Mâm Ngũ Quả Bưởi Đỏ',
  emoji: '🍊',
  description: 'Nải chuối xanh ôm bưởi đỏ chữ Lộc, quýt, lê vàng, hoa mai và thẻ Phúc Lộc.',
  primaryGroup: 'shelf',
  canOverflowToTree: true,
  accentColor: '#c1121f',
  glbPath: '/models/mam-ngu-qua-bac.glb', // <- Thêm dòng này
}
```

3. Lưu file và tải lại trình duyệt — `TetItemMesh.tsx` sẽ tự động ưu tiên nạp `.glb` và tự quay về mô hình procedural mặc định nếu đường dẫn bị lỗi hoặc file chưa sẵn sàng.
