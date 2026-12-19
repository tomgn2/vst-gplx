# Học Lái Xe VST — bản thử nghiệm

Ứng dụng ôn thi lý thuyết giấy phép lái xe hạng A1, A, B, C, D. Next.js 16 (App Router), React 19, PostgreSQL, giao diện tiếng Việt, responsive.

Gồm hai phần:

- **Trang công khai (SEO):** trang chủ, hướng dẫn theo hạng `/gplx/[hang]`, trang chủ đề (`/hoc-bang-lai-xe-may`, `/hoc-bang-lai-xe-o-to`, `/hoc-bang-lai-xe-b2`), cẩm nang `/blog`, `sitemap.xml`, `robots.txt`. Không cần cơ sở dữ liệu.
- **Khu học viên:** ôn tập `/hoc/[hang]`, thi thử `/thi-thu/[hang]`, tiến độ `/tien-do`, lịch sử thi `/lich-su?hang=…`, tài khoản `/tai-khoan`. Đọc ngân hàng câu hỏi từ PostgreSQL qua API `/api/v1/student`.

## Tính năng khu học viên

- Ôn toàn bộ câu, ôn câu điểm liệt, ôn lại câu sai (cần đăng nhập), thi thử ngẫu nhiên có đếm ngược.
- Đề thi thử lấy ngẫu nhiên từ ngân hàng của hạng, luôn có đúng một câu điểm liệt. Cơ cấu chủ đề chưa mô phỏng đề sát hạch chính thức.
- Số câu, thời gian và điểm đạt theo hạng nằm trong `rules` ở `app/api/v1/student/route.js` (A1 25/19 phút/22, A 25/19/23, B 30/20/27, C 40/24/36, D 45/26/41). Sai câu điểm liệt là không đạt. **Cần đối chiếu lại với quy định hiện hành trước khi dùng thật.**
- **Khách** dùng được ôn tập và thi thử không cần tài khoản. Đề được ký HMAC, hiệu lực 1 giờ (khóa ký sinh lại mỗi lần khởi động máy chủ); bài thi chấm ở máy chủ và bị từ chối nếu nộp quá hạn hơn 60 giây. Không lưu tiến độ.
- **Học viên đăng nhập** (email + mật khẩu 10–128 ký tự, băm scrypt, phiên 7 ngày trong cookie httpOnly): lưu tiến độ từng câu, tỷ lệ đúng, câu sai, lịch sử và xem lại bài thi. Giờ hết hạn bài thi lưu ở máy chủ; đồng hồ trên trình duyệt đếm theo số giây còn lại máy chủ trả về.

## Chạy tại máy

```sh
npm install
npm run dev
```

Mở http://localhost:3000. Trang công khai chạy được ngay. Khu học viên báo "Bản dev chưa được cấu hình" cho tới khi có cơ sở dữ liệu (xem dưới).

### Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL (mẫu trong `.env.example`). |
| `STUDENT_DEV=1` | Bật API học viên (cùng `DATABASE_URL`); đồng thời đặt `noindex` cho toàn site, sitemap rỗng và robots chặn tất cả. |
| `STUDENT_HTTPS=1` | Bật API học viên khi phục vụ qua HTTPS; cookie dùng tiền tố `__Host-` và cờ Secure. |
| `QUESTION_IMAGE_ORIGIN` | Nếu đặt, `/question-images/:file` được rewrite tới máy chủ ảnh này. |
| `SITE_URL` | Tên miền dùng cho metadata, sitemap, robots (mặc định `https://gplx.vst.edu.vn`). |

Đặt biến trong `.env.local`. File `.env` hiện có chứa thông tin VPS, không phải cấu hình PostgreSQL.

### Chuẩn bị cơ sở dữ liệu

Trong một cơ sở dữ liệu PostgreSQL riêng:

1. Tạo bảng: `psql -f db/schema.sql` rồi `psql -f db/student.sql`.
2. Nhập ngân hàng câu hỏi từ PDF của Cục CSGT (cần Python và PyMuPDF `pip install pymupdf`). Script in ra một giao dịch SQL có kiểm tra số câu, số câu điểm liệt và số ảnh:

   ```sh
   python scripts/import-csgt.py "Tài liệu_Bộ 250 câu hỏi hạng A1,A.pdf" > a-a1.sql          # 250 câu, hạng A và A1
   python scripts/import-csgt.py "Bộ 600 câu hỏi thi lý thuyết lái xe_daotaolaixehd.com.vn.pdf" b-c-d > b-c-d.sql   # 600 câu, hạng B, C, D
   psql -f a-a1.sql && psql -f b-c-d.sql
   ```

   Ảnh câu hỏi được nhúng dạng `data:image/png;base64`. Trên VPS, `scripts/migrate-question-images.py` chuyển chúng thành file WebP và cập nhật `image_url` thành `/question-images/…` cho hai cơ sở dữ liệu `gplx_dev` và `gplx_prod`.
3. Đặt `STUDENT_DEV=1` và `DATABASE_URL`, khởi động lại Next.js.

### Xem bản dev trên VPS

Bản dev chạy riêng, dùng cơ sở dữ liệu `gplx_dev`. Mở đường hầm SSH tới cổng dev của VPS:

```sh
ssh -N -L 3101:127.0.0.1:3101 root@222.255.184.52
```

Giữ phiên SSH mở và truy cập http://127.0.0.1:3101. Tạo tài khoản bằng email và mật khẩu; bản dev chưa gửi thư xác minh.

## Cấu trúc thư mục

| Đường dẫn | Nội dung |
|---|---|
| `app/landing.jsx`, `app/gplx`, `app/[chu-de]`, `app/blog` | Trang công khai |
| `app/student.jsx`, `app/hoc`, `app/thi-thu`, `app/(personal)` | Khu học viên (một component client dùng chung) |
| `app/api/v1/student/route.js` | API học viên: đăng ký/đăng nhập, bắt đầu bài, trả lời, nộp, xem lại, đổi hạng |
| `lib/gplx.js`, `lib/blog.js` | Mô tả các hạng và nội dung cẩm nang |
| `db/schema.sql`, `db/student.sql` | Bảng ngân hàng câu hỏi và bảng học viên |
| `app/site-header.jsx`, `app/site.css` | Logo, đầu trang và chân trang dùng chung cho mọi trang |
| `app/tokens.css`, `app/style.css` | Biến thiết kế (màu, bo góc, chữ) và CSS nền toàn site |
| `scripts/` | Nhập câu hỏi từ PDF, chuyển ảnh sang WebP, tạo logo |

## Giao diện và logo

- Màu lấy từ logo VST: xanh `#034D11` cho tiêu đề, liên kết, trạng thái đúng/đạt; cam `#FA6E03` cho nút hành động chính (chữ tối trên nền cam, vì chữ cam trên nền trắng không đủ tương phản; chữ cam dùng `#B84F00`). Lỗi và câu sai dùng đỏ `#B42318`, tách khỏi màu cam thương hiệu.
- Mọi màu, bo góc và font khai báo trong `app/tokens.css`. CSS của từng khu (`landing.css`, `blog.css`, `student.css`, `site.css`) chỉ dùng các biến này. Nút dùng chung: `.btn.btn-primary` (cam) và `.btn.btn-secondary` (viền xanh).
- Logo gốc nền đen ở `samples/vst-logo-source.png`. Khi có logo mới, thay file đó rồi chạy `node scripts/make-logo.cjs` để tạo lại `public/brand/vst-logo.{png,webp}` (nền trong suốt) và favicon `app/icon.png`, `app/apple-icon.png` (chữ "T" và mũ tốt nghiệp). Script tách nền theo ba màu phẳng của logo; nếu logo mới đổi màu hoặc bố cục, cập nhật bảng màu và tọa độ cắt favicon trong script.

### Phần còn lại từ bản demo cũ

`lib/demo.js`, `db/demo.sql` và API `/api/v1/attempts` thuộc bản demo 5 câu minh họa trước đây (trang demo đã được gỡ). API `/api/v1/attempts` không có đăng nhập, chỉ thao tác tài khoản mẫu cố định và tự tắt (404) khi đặt `STUDENT_DEV` hoặc `STUDENT_HTTPS`. Không dùng nó cho dữ liệu học viên thật.

## Nguồn và điều kiện đưa vào sử dụng

- Tham khảo UI: [shadcn/ui](https://github.com/shadcn-ui/ui), [Tremor](https://github.com/tremorlabs/tremor), [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill). Giao diện được viết bằng CSS riêng.
- Nguồn ưu tiên đối chiếu ngân hàng đề và quy tắc sát hạch: [Cục CSGT — Đào tạo sát hạch cấp GPLX](https://csgt.bocongan.gov.vn/tintuc/dao-tao-sat-hach-cap-gplx). Các kho [PhamMemTuLuyen_600Cau_BCA](https://github.com/TruongJeng/PhamMemTuLuyen_600Cau_BCA) và [600cauhoisathach.2025](https://github.com/letuantbvn/600cauhoisathach.2025) không khai báo giấy phép; dự án không sao chép dữ liệu từ đó.
- Trước khi dùng thật: xác minh ngân hàng câu hỏi đã nhập và danh sách câu điểm liệt, đối chiếu số câu/thời gian/điểm đạt theo hạng, thêm xác minh email và giới hạn số lần đăng nhập, xóa phiên hết hạn định kỳ, và gỡ phần demo cũ nếu không cần.
