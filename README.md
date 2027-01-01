# Tuất Tweaks

Source tweak cho [jinsb](https://github.com/34306/jinsb) (iOS 27.0 – 27.2.1), làm cho iPhone có tai thỏ.

Trong jinsb, mở **Sources → +** rồi dán link này:

```
https://raw.githubusercontent.com/naq209/jinsb-tweaks/main/repo.json
```

## NotchCall 0.2 (thử nghiệm)

Tai thỏ nở ra khi có người gọi: tên người gọi, nút từ chối và nút nghe. Kiểu Dynamic Island, nhưng giữ hình tai thỏ.

![Mô phỏng NotchCall](notchcall.gif)

*Ảnh động là mô phỏng trên máy tính, không quay từ iPhone.*

- Vuốt tai thỏ lên để thu lại và dùng biểu ngữ gọi của iOS.
- Cần để **Cài đặt → Ứng dụng → Điện thoại → Cuộc gọi đến → Biểu ngữ**.
- Khi máy khoá, xoay ngang hoặc đang có cuộc gọi khác, iOS hiện cuộc gọi như bình thường.

### Giả lập người gọi

Trong cài đặt của tweak, gạt **Gọi thử** để tai thỏ nở ra như có người gọi thật. Chọn được tên, gọi bằng app nào, chờ bao lâu, đổ chuông bao lâu và có rung hay không. Gạt lại để dừng. Phần này không gọi cho ai; có cuộc gọi thật thì cuộc gọi thật được ưu tiên.

Bản này **chưa được thử trên máy thật**. Kích thước mặc định dành cho iPhone 13.

### Thay đổi

- **0.2**: giả lập người gọi; chuyển động mở và thu theo số đo của Dynamic Island; chữ và nút lớn dần ra từ tai thỏ.
- **0.1**: bản đầu.

## Mã nguồn

`tweak.js` là mã của tweak, `package.json` là phần cài đặt của nó. `repo.json` là file jinsb đọc, gộp cả hai, được tạo bằng `tools/make_source.py --inline` trong repo của jinsb.

## Giấy phép

[GPL-3.0](LICENSE). Cách tạo cửa sổ và nhận thao tác chạm dựa theo Edge Launcher của [Jond_ie](https://github.com/Jond-ie/jinsb-repo) (GPL-3.0). Số đo chuyển động của Dynamic Island lấy từ [agent-island](https://github.com/vihAan02/agent-island) (MIT). jinsb là của [34306](https://github.com/34306/jinsb).
