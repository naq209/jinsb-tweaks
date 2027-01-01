# Tuất Tweaks

Source tweak cho [jinsb](https://github.com/34306/jinsb) (iOS 27.0 – 27.2.1), làm cho iPhone có tai thỏ.

Trong jinsb, mở **Sources → +** rồi dán link này:

```
https://raw.githubusercontent.com/naq209/jinsb-tweaks/main/repo.json
```

| Tweak | Bản | Để làm gì |
| --- | --- | --- |
| [MilkyWay Fix](#milkyway-fix-01-thử-nghiệm) | 0.1 | Cửa sổ của MilkyWay không còn bị kẹt dưới đồng hồ |
| [NotchCall](#notchcall-02-thử-nghiệm) | 0.2 | Tai thỏ nở ra khi có người gọi |

Cả hai **chưa được thử trên máy thật**, mới chạy qua bản mô phỏng trên máy tính. Các ảnh bên dưới cũng là mô phỏng.

## MilkyWay Fix 0.1 (thử nghiệm)

Bản sửa đi kèm cho MilkyWay có sẵn trong jinsb. MilkyWay vẫn là bản gốc và phải đang bật.

Nút xanh của MilkyWay phóng cửa sổ bằng đúng màn hình, nên ba nút điều khiển nằm dưới đồng hồ và không bấm được nữa. Tweak này sửa như sau:

![Trước và sau khi có MilkyWay Fix](images/milkyway-fix.png)

- **Nút xanh** phóng cửa sổ to hết cỡ mà vẫn bấm được, bấm lại để về cỡ cũ.
- **Cửa sổ kẹt** dưới đồng hồ hoặc ngoài màn hình tự quay về.
- **Thanh ở mép dưới** mỗi cửa sổ: vuốt lên để đóng (hoặc thu nhỏ, chọn trong cài đặt).
- **Ba nút** to hơn một chút.
- **Cửa sổ né bàn phím**, bàn phím tắt thì về chỗ cũ.
- **Biểu tượng bàn phím** trên thanh tiêu đề: dùng khi chạm vào ô chữ mà bàn phím không hiện. Khi biểu tượng đang xanh, chỉ cửa sổ đó gõ được; bấm lần nữa để trả bàn phím cho app bên dưới.

Gõ chữ trong cửa sổ cần jinsb 2.4.0 trở lên.

## NotchCall 0.2 (thử nghiệm)

Tai thỏ nở ra khi có người gọi: tên người gọi, nút từ chối và nút nghe. Kiểu Dynamic Island, nhưng giữ hình tai thỏ.

![Mô phỏng NotchCall](images/notchcall.gif)

- Vuốt tai thỏ lên để thu lại và dùng biểu ngữ gọi của iOS.
- Cần để **Cài đặt → Ứng dụng → Điện thoại → Cuộc gọi đến → Biểu ngữ**.
- Khi máy khoá, xoay ngang hoặc đang có cuộc gọi khác, iOS hiện cuộc gọi như bình thường.
- Kích thước mặc định dành cho iPhone 13.

### Giả lập người gọi

Trong cài đặt của tweak, gạt **Gọi thử** để tai thỏ nở ra như có người gọi thật. Chọn được tên, gọi bằng app nào, chờ bao lâu, đổ chuông bao lâu và có rung hay không. Gạt lại để dừng. Phần này không gọi cho ai; có cuộc gọi thật thì cuộc gọi thật được ưu tiên.

### Thay đổi

- **0.2**: giả lập người gọi; chuyển động mở và thu theo số đo của Dynamic Island; chữ và nút lớn dần ra từ tai thỏ.
- **0.1**: bản đầu.

## Mã nguồn

Mỗi tweak nằm trong một thư mục ở `src/tweaks`: `tweak.js` là mã, `package.json` là phần giới thiệu và cài đặt. `repo.json` là file jinsb đọc, gộp tất cả, được tạo bằng công cụ trong repo của jinsb:

```
python3 tools/make_source.py <thư mục src> --inline repo.json
```

## Giấy phép

[GPL-3.0](LICENSE).

- Cách tạo cửa sổ và nhận thao tác chạm dựa theo Edge Launcher của [Jond_ie](https://github.com/Jond-ie/jinsb-repo) (GPL-3.0).
- Cách trao bàn phím cho một cửa sổ và biết vị trí bàn phím dựa theo PullOver Pro của c1d3r và [Jond_ie](https://github.com/Jond-ie/jinsb-repo) (GPL-3.0).
- Số đo chuyển động của Dynamic Island lấy từ [agent-island](https://github.com/vihAan02/agent-island) (MIT).
- jinsb và MilkyWay Reborn là của [34306](https://github.com/34306/jinsb).
