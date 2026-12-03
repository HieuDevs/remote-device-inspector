# Device Inspector

[English](README.md) · **Tiếng Việt**

Xem mọi request API mà app mobile gửi đi, và điều khiển điện thoại Android ngay trên trình duyệt. Tự host, không cần root, không cần cài chứng chỉ CA.

![Soi API](docs/media/api-demo.gif)

## Lợi ích

- **Debug API mà không phải đoán.** Đủ headers và body, cả HTTPS, không bao giờ bị cắt. JSON, SSE, ảnh, PDF, frame WebSocket đều hiển thị đúng kiểu.
- **Hỗ trợ người dùng ngay trên máy của họ.** Họ đọc cho bạn mã 9 số; bạn thấy màn hình, chạm, gõ phím và duyệt file. Họ dừng được bất cứ lúc nào.
- **Dùng được ở mọi nơi.** Điện thoại và trình duyệt đều tự kết nối ra relay, không cần IP công khai. Chạy qua USB, Wi-Fi hoặc tunnel HTTPS.
- **Setup trong 5 phút.** Thêm một interceptor vào app (Flutter, Android, iOS, React Native), hoặc không cần sửa app nếu dùng HTTP proxy.

![Điều khiển Android](docs/media/device-demo.gif)

## Bắt đầu nhanh

Với coding agent (Claude Code, Codex, Cursor…), mở agent trong thư mục repo và gửi:

```
Đọc SETUP.md và setup dự án này giúp tôi.
```

Hoặc tự làm. Cần [Bun](https://bun.com) ≥ 1.4 và Node ≥ 20.19.

```bash
make server        # → http://localhost:8080
```

| Muốn | Làm |
| :--- | :--- |
| Soi API của app | Mở **API** và làm theo hướng dẫn có sẵn (copy interceptor, bấm **Send test**). |
| Điều khiển điện thoại Android | `make run` (cắm USB) hoặc cài bản build từ `make apk`. Trên điện thoại: bật **Remote control**, bấm **Start sharing**, rồi nhập mã ở mục **Device**. Cần JDK 17 và Android SDK. |
| Truy cập từ bên ngoài | `make tunnel`, rồi dùng domain HTTPS được in ra. |

## Tài liệu

- [docs/reference.vi.md](docs/reference.vi.md): ingest API, mẹo dùng dashboard, giao thức relay và thiết bị, giới hạn, xử lý sự cố.
- [SETUP.md](SETUP.md): hướng dẫn setup từng bước.

> **Bảo mật:** đây là công cụ dev, không có đăng nhập. Ai truy cập được relay đều đọc được traffic đã bắt. Chỉ chạy trong mạng tin cậy.
