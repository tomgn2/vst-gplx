# Bật khu quản lý học viên

Chạy lại `db/manager.sql` khi nâng cấp để cấp mã mời 4 ký tự cho cả lớp và quản lý. Link 32 ký tự cũ vẫn dùng được; đổi mã lớp sẽ vô hiệu hóa cả hai mã cũ của lớp. Tài khoản database của ứng dụng cần quyền thực thi `next_training_invite()` và thêm bản ghi vào `training_invite_codes`.

Áp dụng `db/manager.sql` trên PostgreSQL sau `db/schema.sql` và `db/student.sql`:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/manager.sql
```

Người quản lý đăng ký tài khoản VST bình thường. Sau khi xác nhận đúng tài khoản, quản trị viên cấp quyền bằng SQL (thay email và họ tên mẫu):

```sql
INSERT INTO manager_accounts(account_id, display_name)
SELECT id, 'Tên người quản lý' FROM student_accounts
WHERE email = 'quanly@example.com'
ON CONFLICT (account_id) DO UPDATE
SET display_name = excluded.display_name;
```

Nếu đã cài phiên bản đầu, chạy lại `db/manager.sql` để thêm `manager_note` và `reminder`. Mở `/quan-ly`, tạo lớp và gửi link/QR lớp hoặc link tuyển sinh của quản lý. Học viên vào `/lop-hoc` để xem lớp, đọc lời nhắc mới nhất, hủy yêu cầu hoặc rời lớp. Khóa hoặc đổi mã chỉ ảnh hưởng đến lời mời; yêu cầu đã gửi vẫn có thể được xử lý.

Mỗi lớp hiện có một người quản lý chính. Chỉ tài khoản quản lý lớp được xem danh sách. Thống kê tiến độ dùng ngân hàng đang áp dụng của hạng đó; lịch sử thi chỉ gồm đề đã nộp bắt đầu sau lần duyệt hiện tại. Nếu học viên rời lớp và tham gia lại, mốc chia sẻ bắt đầu lại sau khi được duyệt lần nữa.

Khi triển khai, dùng cả `package-lock.json` mới (`qrcode` cho link mời), chạy migration trên đúng database trước khi chuyển bản build. Ưu tiên chạy trên môi trường dev và kiểm tra với hai tài khoản trước khi đưa lên production.
