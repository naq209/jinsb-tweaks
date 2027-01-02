# Tuất Tweaks

Source tweak cho [jinsb](https://github.com/34306/jinsb) (iOS 27.0 – 27.2.1), làm cho iPhone có tai thỏ.

Trong jinsb, mở **Sources → +** rồi dán link này:

```
https://raw.githubusercontent.com/naq209/jinsb-tweaks/main/repo.json
```

| Tweak | Bản | Để làm gì |
| --- | --- | --- |
| [MilkyWay Fix](#milkyway-fix-011-thử-nghiệm) | 0.11 | Cửa sổ ứng dụng của MilkyWay theo kiểu iPadOS, và bong bóng chat như Android |
| [NotchCall](#notchcall-06-thử-nghiệm) | 0.6 | Tai thỏ nở ra khi có cuộc gọi, xem video, giữ ảnh kéo thả, hiện mã OTP, báo sạc, im lặng, âm lượng |
| [PianoPad](#pianopad-02-thử-nghiệm) | 0.2 | Mở khoá iPhone bằng đàn piano, có mật khẩu riêng cho đàn |
| [BadgeFix](#badgefix-01-thử-nghiệm) | 0.1 | Sửa lỗi badge đỏ phóng to che màn hình sau khi tắt Không làm phiền |

Tất cả **chưa được thử kỹ trên máy thật**, chủ yếu mới chạy qua bản mô phỏng trên máy tính. Các ảnh bên dưới cũng là mô phỏng.

## MilkyWay Fix 0.11 (thử nghiệm)

Giao diện mới cho các cửa sổ ứng dụng của MilkyWay có sẵn trong jinsb, theo kiểu cửa sổ của iPadOS. MilkyWay vẫn là bản gốc và phải đang bật.

![Mô phỏng MilkyWay Fix](images/milkyway-fix.webp)

| Muốn | Thì |
| --- | --- |
| Mở | Nhấn giữ biểu tượng ứng dụng, chọn **Mở trong cửa sổ** |
| Di chuyển | Kéo mép trên |
| Đổi cỡ | Kéo góc dưới bên phải |
| Đóng, thu nhỏ, toàn màn hình | Chạm ba chấm, rồi chạm nút đỏ, vàng hoặc xanh |
| Đóng nhanh | Vuốt thanh home của cửa sổ lên |
| Thu nhỏ nhanh | Hất cửa sổ ra cạnh màn hình |
| Toàn màn hình nhanh | Chạm hai lần vào mép trên |
| Dùng lại cửa sổ đã thu nhỏ | Chạm biểu tượng ở cạnh màn hình; kéo để dời chỗ, thả vào dấu ✕ ở dưới để đóng |

- **Toàn màn hình** là mở chính ứng dụng đó ra, nên đồng hồ và thanh home hoạt động như bình thường. Nút xanh gốc của MilkyWay chỉ phóng cửa sổ bằng màn hình, nên ba nút bị đồng hồ che mất.
- **Bàn phím** hiện lên thì cửa sổ tự né, tắt đi thì cửa sổ về chỗ cũ. Gõ chữ trong cửa sổ cần jinsb 2.4.0 trở lên. Nếu chạm vào ô chữ mà bàn phím không hiện, bật **Bàn phím chỉ dành cho cửa sổ** trong cài đặt của tweak.
- **Xoay máy**: cửa sổ xoay theo màn hình, không theo máy. Đang khoá xoay hoặc ở Màn hình chính thì cửa sổ đứng yên.
- Tắt tweak thì cửa sổ trở về như MilkyWay gốc.

### Bong bóng chat

Có tin nhắn mới thì biểu tượng của ứng dụng nhắn tin nổi lên ở cạnh màn hình. Badge đỏ của nó nở ra thành nội dung tin nhắn, vài giây sau thu lại thành số tin chưa xem.

![Mô phỏng bong bóng chat](images/milkyway-chat.png)

| Muốn | Thì |
| --- | --- |
| Mở thẳng đoạn chat vừa có tin | Chạm dòng tin màu đỏ |
| Xem 3 đoạn chat gần nhất | Chạm bong bóng |
| Mở một đoạn chat | Chạm đoạn đó: bong bóng chạy lên góc trên của bên nó đang đứng, đoạn chat mở kín màn hình ở dưới |
| Thu nhỏ | Chạm lại bong bóng, chạm ra ngoài đoạn chat, hoặc vuốt thanh home (ứng dụng bên dưới vẫn mở; vuốt lần nữa mới thoát) |
| Chuyển sang ứng dụng chat khác | Chạm bong bóng của nó ở hàng trên cùng |
| Dời chỗ | Kéo bong bóng |
| Đóng | Thả vào dấu ✕ ở dưới, hoặc nhấn giữ rồi chạm ✕ |

**Thư mục bong bóng.** Có từ hai bong bóng trở lên mà 3 giây không dùng tới, chúng gộp thành một icon giống thư mục ở Màn hình chính, badge đỏ là tổng số tin chưa xem.

![Mô phỏng thư mục bong bóng](images/milkyway-folder.webp)

| Muốn | Thì |
| --- | --- |
| Hiện các ứng dụng trong thư mục | Ấn giữ thư mục (chạm cũng được) |
| Xem 3 đoạn chat của một ứng dụng | Kéo ngón tay đang giữ tới ứng dụng rồi thả, hoặc thả tay rồi chạm ứng dụng |
| Đóng lại | Chạm ra ngoài, hoặc chạm dấu ✕ |
| Dời thư mục | Kéo nó |
| Đóng hết bong bóng | Kéo thư mục, thả vào dấu ✕ ở dưới |
| Lấy một ứng dụng ra | Mở thư mục, kéo ứng dụng đó ra ngoài |

- **Chưa gộp** khi danh sách hay đoạn chat đang mở, khi dòng tin đỏ còn hiện, hoặc khi tay đang kéo. Tin mới của ứng dụng nằm trong thư mục vẫn nở ra từ thư mục, kèm icon của ứng dụng đó.
- **Không thích gộp** thì tắt **Tự gộp thành thư mục sau 3 giây**.
- **Thử trước**: gạt **Tin nhắn thử** trong cài đặt của tweak, bong bóng hiện sau vài giây. Tin thử chỉ mở ứng dụng, không mở đoạn chat.
- **Thông báo đẩy** của các ứng dụng có bong bóng không thả xuống nữa, vì nội dung đã hiện ở badge đỏ. Tiếng, rung và Trung tâm thông báo vẫn như cũ. Khi máy khoá, khi đang ở trong chính ứng dụng đó, hoặc khi MilkyWay tắt thì iOS hiện thông báo như thường. Muốn giữ thông báo đẩy thì tắt **Tin hiện ở badge đỏ, thay thông báo đẩy**.
- **Khi gõ chữ**, phần mà ứng dụng chừa trống cho bàn phím được cắt đi, nên ô nhập nằm ngay trên bàn phím thật. Phần chừa cho đồng hồ và thanh home cũng được cắt.
- **Muốn mở trong cửa sổ** như bản 0.3 thì đổi **Đoạn chat mở ra** thành **Cửa sổ**. Khi xoay ngang, đoạn chat luôn mở trong cửa sổ.
- **Ứng dụng**: có sẵn Zalo, Messenger, Tin nhắn, Telegram, WhatsApp, Instagram, Discord, Viber và LINE. Muốn thêm hay bớt thì sửa ô **Ứng dụng có bong bóng**, ghi tên như dưới biểu tượng của ứng dụng.
- **Tin nhắn lấy từ thông báo của iOS**, nên ứng dụng phải được bật thông báo, và danh sách chỉ có những đoạn chat có tin mới từ lúc Inject.
- **Mở đúng đoạn chat**: tweak báo cho ứng dụng giống như khi bạn chạm vào thông báo của nó. Ứng dụng nào không nhận thì chỉ mở ra như thường.
- **Riêng tư**: tên và nội dung chỉ nằm trong bộ nhớ của máy, mất khi khởi động lại. Tweak không lưu ra file, không gửi đi đâu và không ghi vào Log. Trên Màn hình khoá không có gì hiện ra. Tắt **Hiện nội dung tin nhắn** thì danh sách chỉ còn tên và số tin.

### Thay đổi

- **0.11**: bong bóng không dùng 3 giây thì gộp thành một thư mục; ấn giữ rồi kéo hoặc chạm để chọn ứng dụng. Đoạn chat và cửa sổ đổi kích thước theo bàn phím nhanh hơn, trên bản mô phỏng từ khoảng 0,6 giây còn khoảng 0,3 giây.
- **0.10**: thoát đoạn chat xong, tweak kiểm tra xem còn gì chắn màn hình chính không (cửa sổ bàn phím của iOS hoặc của MilkyWay, lớp còn sót) và dọn đi, để vuốt chuyển trang lại được. Nhật ký ghi lại thứ đã dọn. Dấu x ở cạnh dưới không còn sót lại khi biểu tượng biến mất lúc đang kéo.
- **0.9**: mở đoạn chat không còn bị đen khi iOS đã tắt ứng dụng chat dưới nền; ứng dụng được khởi động trước, trong lúc chờ hiện biểu tượng của nó.
- **0.8**: ô nhập tin nhắn không còn bị bàn phím che một phần; tweak tự dò mép trên bàn phím, kể cả khi đổi sang bàn phím cao hơn hoặc thấp hơn.
- **0.7**: thu đoạn chat khi đang gõ thì bàn phím được trả lại, không còn tự nhảy lên và gõ nhầm vào ứng dụng chat. Ứng dụng chat ngủ khi bong bóng thu lại, nên mở lại chậm hơn khoảng nửa giây. Cửa sổ thu nhỏ trong lúc đang gõ cũng vậy.
- **0.6**: đang mở đoạn chat từ bong bóng mà vuốt thanh home thì chỉ thu đoạn chat, không thoát ứng dụng bên dưới.
- **0.5**: nội dung tin nhắn hiện ở badge đỏ của bong bóng, thay cho thông báo đẩy.
- **0.4**: đoạn chat mở kín màn hình bên dưới bong bóng, như Android; cắt phần bàn phím trong ứng dụng khi gõ chữ.
- **0.3**: bong bóng chat; kéo biểu tượng ở cạnh màn hình vào dấu ✕ để đóng.
- **0.2**: làm lại toàn bộ giao diện và chuyển động; cửa sổ mở ra từ biểu tượng ứng dụng ngay khi chọn; thu nhỏ thành biểu tượng; toàn màn hình thật; xoay theo màn hình; menu bằng tiếng Việt.
- **0.1**: cửa sổ không còn bị kẹt dưới đồng hồ; vuốt để đóng; né bàn phím.

## NotchCall 0.6 (thử nghiệm)

Tai thỏ nở ra khi có người gọi: tên người gọi, nút từ chối và nút nghe. Kiểu Dynamic Island, nhưng giữ hình tai thỏ.

![Mô phỏng NotchCall](images/notchcall.gif)

- Vuốt tai thỏ lên để thu lại và dùng biểu ngữ gọi của iOS.
- Cần để **Cài đặt → Ứng dụng → Điện thoại → Cuộc gọi đến → Biểu ngữ**.
- Khi máy khoá, xoay ngang hoặc đang có cuộc gọi khác, iOS hiện cuộc gọi như bình thường.
- Kích thước mặc định dành cho iPhone 13.

### Báo trạng thái

![Mô phỏng tai thỏ báo trạng thái](images/notchcall-status.webp)

Tai thỏ rộng ra hai bên vài giây rồi tự thu lại, mỗi mục tắt được trong cài đặt của tweak:

- **Cắm sạc**: phần trăm pin, hoặc báo đã đầy.
- **Gạt im lặng**: im lặng hay có chuông.
- **Chỉnh âm lượng**: thanh âm lượng, thay cho thanh của iOS ở cạnh màn hình.

Khi máy khoá, xoay ngang hoặc đang có cuộc gọi, iOS hiện như bình thường. Có người gọi đến đúng lúc đó thì cuộc gọi được ưu tiên.

### Giữ ảnh trên tai thỏ

![Mô phỏng giữ ảnh trên tai thỏ](images/notch-shelf.png)

Ấn giữ một ảnh trong ứng dụng rồi kéo, hoặc kéo ảnh thu nhỏ vừa chụp màn hình: tai thỏ mở ra, thả ảnh vào là được giữ lại.

| Muốn | Làm |
| --- | --- |
| Sao chép ảnh | Chạm bên trái tai thỏ |
| Mở ảnh xuống, thu lại | Chạm bên phải |
| Chỉnh to nhỏ | Kéo thanh ở mép dưới, hoặc chụm hai ngón |
| Bỏ ảnh | Chạm thùng rác, hoặc vuốt lên khi đã thu lại |

- Ứng dụng không cho kéo ảnh: sao chép ảnh hoặc chụp màn hình, tai thỏ hiện **Giữ ảnh**, chạm vào là giữ.
- Giữ một ảnh, thả ảnh khác vào thì thay. Ảnh nằm trong bộ nhớ tạm, respring là mất.
- Khi máy khoá hoặc xoay ngang thì ẩn đi.
- Kéo thả cần jinsb 2.4.0 trở lên.

### Xem video trên tai thỏ

![Mô phỏng video trên tai thỏ](images/notch-video.webp)

Mặc định tắt, bật ở **Xem video trên tai thỏ (thử nghiệm)**. Mở video nổi (PiP) ở ứng dụng có hỗ trợ, video tự treo dưới tai thỏ.

| Muốn | Làm |
| --- | --- |
| Dừng, phát tiếp | Chạm vào video |
| Ẩn đi | Vuốt lên: video dừng và thu vào tai thỏ |
| Xem tiếp | Chạm một trong hai bên tai thỏ |
| Tách thành video nổi bình thường | Ấn giữ video rồi kéo xuống |
| Gắn lại | Kéo video nổi tới tai thỏ, thả vào khung **Thả video vào đây** |
| Chỉnh to nhỏ | Kéo thanh ở mép dưới, hoặc chụm hai ngón |
| Về ứng dụng | Chạm nút hai mũi tên ở góc dưới bên phải |
| Đóng video | Chạm dấu ✕, hoặc vuốt lên lần nữa khi đã ẩn |

- Ứng dụng phải cho xem PiP. Ứng dụng không có PiP thì tai thỏ không lấy được video.
- Tách ra rồi thả tay, video về góc mà iOS đang để nó, không đứng yên chỗ vừa thả.
- Không muốn video tự gắn vào thì tắt **Video nổi tự gắn vào tai thỏ**, khi đó chỉ gắn khi bạn kéo tới.
- Khi máy khoá hoặc xoay ngang, video trở về video nổi của iOS, sau đó tự gắn lại.
- Kéo video nổi vào tai thỏ cần jinsb 2.4.0 trở lên.

### Mã OTP và nhắc rút sạc

- **Mã OTP**: thông báo có mã thì tai thỏ hiện mã, chạm để chép. Chỉ hiện khi máy đang mở khoá; mã không được ghi vào Log.
- **Nhắc rút sạc**: pin sạc tới mức đã chọn (mặc định 80%) thì kêu, rung và hiện trên tai thỏ. Chỉ nhắc, không tự ngắt sạc.

### Giả lập người gọi

Trong cài đặt của tweak, gạt **Gọi thử** để tai thỏ nở ra như có người gọi thật. Chọn được tên, gọi bằng app nào, chờ bao lâu, đổ chuông bao lâu và có rung hay không. Gạt lại để dừng. Phần này không gọi cho ai; có cuộc gọi thật thì cuộc gọi thật được ưu tiên.

### Thay đổi

- **0.6**: xem video nổi (PiP) dưới tai thỏ; vuốt lên để ẩn, ấn giữ kéo xuống để tách ra, kéo về để gắn lại. Mặc định tắt.
- **0.5**: sao chép ảnh nhẹ hơn: ảnh được ghi ngoài luồng giao diện, mỗi lần một ảnh, và không ghi lại nếu ảnh đó vẫn đang nằm trong bộ nhớ tạm.
- **0.4**: giữ ảnh kéo thả lên tai thỏ; mã OTP chạm để chép; nhắc rút sạc.
- **0.3**: báo khi cắm sạc, gạt im lặng, chỉnh âm lượng.
- **0.2**: giả lập người gọi; chuyển động mở và thu theo số đo của Dynamic Island; chữ và nút lớn dần ra từ tai thỏ.
- **0.1**: bản đầu.

## PianoPad 0.2 (thử nghiệm)

Màn hình mật mã của iPhone thành một cây đàn piano. Đàn có thể có mật khẩu riêng, là một giai điệu tối đa 30 nốt, không cần giống mật mã số.

![Mô phỏng PianoPad](images/pianopad.webp)

| Phím | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 0 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Nốt | Đô | Rê | Mi | Fa | Sol | La | Si | Đô | Rê | Mi |

### Mật khẩu riêng cho đàn

1. Trong cài đặt của tweak, ghi dãy số trên phím vào ô **Mật khẩu đàn**, từ 4 đến 30 nốt, ví dụ `5565 87`. Phím đen ghi thêm `#` sau phím trắng bên trái nó, ví dụ `1#`.
2. Khoá máy rồi mở khoá bằng số một lần. Từ đó đàn mở được máy. Sau mỗi lần Inject lại cũng làm bước này.
3. Gạt **Đánh thử** để tập trước: màn hình hiện dãy nốt vừa đánh và báo khi đúng mật khẩu.

- **Đánh sai** thì hàng chấm rung, cứ đánh lại từ đầu, không tính là nhập sai mật mã iPhone. Sai 5 lần thì đàn nghỉ cho tới khi máy được mở bằng số hoặc Face ID.
- **Quên** thì bấm nút tròn để dùng bàn phím số, mở khoá rồi vào cài đặt đổi.
- **Đàn phải nhớ mật mã số**, vì iOS chỉ mở khoá khi nhận đúng mật mã đó. Tweak lấy nó lúc bạn mở khoá bằng số và chỉ giữ trong bộ nhớ của SpringBoard: không lưu ra file, không ghi vào Log, không gửi đi đâu. Nó bị xoá khi khởi động lại, khi bỏ mật khẩu đàn, khi tắt tweak, hoặc khi iOS báo mật mã đó sai.
- **Độ an toàn**: mật khẩu đàn ngắn dễ đoán hơn mật mã số, và người đứng gần có thể nhớ giai điệu. Nên dùng từ 6 nốt trở lên. Mật khẩu đàn nằm trong cài đặt của jinsb dưới dạng chữ thường, nên ai dùng được máy lúc đang mở khoá thì xem và đổi được.

### Không đặt mật khẩu đàn

Mười phím trắng là mười số của mật mã iPhone, phím đen chỉ phát tiếng. Mỗi phím bấm đúng nút số của iOS nằm ẩn phía sau, iOS tự kiểm tra và tự đếm số lần sai. Ở chế độ này tweak không đọc mật mã.

### Chung cho cả hai

- **Nút tròn** bên dưới đổi qua lại giữa đàn và bàn phím số của iOS.
- **Có lỗi** thì bàn phím số của iOS hiện lại.
- **Tiếng đàn** theo âm lượng chuông và tắt khi gạt im lặng.
- Sau khi khởi động lại máy chỉ có bàn phím số cho tới khi Inject lại. Đừng quên mật mã bằng số.

### Thay đổi

- **0.2**: mật khẩu riêng cho đàn; Đánh thử hiện dãy nốt vừa đánh.
- **0.1**: bản đầu.

## BadgeFix 0.1 (thử nghiệm)

Sửa lỗi gặp trên iOS 27.0.1: bật rồi tắt Không làm phiền thì badge đỏ của một icon phóng to khoảng 100 lần, che kín màn hình cho tới khi bật lại Không làm phiền hoặc respring.

iOS cho badge nở ra từ 1/100 cỡ thật khi hiện và thu về 1/100 khi ẩn. Nếu hiệu ứng thu nhỏ còn kẹt lại trên badge thì lần hiện sau bị nhân lên 100. BadgeFix gỡ phần bị kẹt đó, và đưa badge về đúng cỡ nếu nó đang bị phóng to. Badge bình thường không bị đụng tới.

- Bật lên và Inject là dùng, không có gì để chỉnh.
- Mỗi lần sửa, tab Log có dòng bắt đầu bằng `BadgeFix: a badge was`, ghi rõ thứ gì bị kẹt.
- Chưa rõ vì sao hiệu ứng bị kẹt: có thể do iOS, có thể do một tweak khác.

## Mã nguồn

Mỗi tweak nằm trong một thư mục ở `src/tweaks`: `tweak.js` là mã, `package.json` là phần giới thiệu và cài đặt. `repo.json` là file jinsb đọc, gộp tất cả, được tạo bằng công cụ trong repo của jinsb:

```
python3 tools/make_source.py <thư mục src> --inline repo.json
```

## Giấy phép

[GPL-3.0](LICENSE).

- Cách tạo cửa sổ và nhận thao tác chạm dựa theo Edge Launcher của [Jond_ie](https://github.com/Jond-ie/jinsb-repo) (GPL-3.0).
- Cách trao bàn phím cho một cửa sổ và biết vị trí bàn phím dựa theo PullOver Pro của c1d3r và [Jond_ie](https://github.com/Jond-ie/jinsb-repo) (GPL-3.0).
- PianoPad lấy ý tưởng từ hai tweak cho iPhone đời cũ: Piano Passcode (2013) và PianoPass của SparkDev (2019). Mã và tiếng đàn đều viết mới.
- Số đo chuyển động của Dynamic Island lấy từ [agent-island](https://github.com/vihAan02/agent-island) (MIT).
- jinsb và MilkyWay Reborn là của [34306](https://github.com/34306/jinsb).
