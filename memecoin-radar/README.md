# เรดาร์มีมคอยน์เรียลไทม์ — Multi-Chain

เรดาร์มีมคอยน์หลายเชนสำหรับเทรดเดอร์ ดึงข้อมูลสดจาก DEX Screener Public API โดยไม่ใช้ข้อมูลจำลอง

## แหล่งข้อมูล

- Top boosted tokens
- Latest boosted tokens
- Latest token profiles
- Token enrichment แยกตาม `chainId` ทีละไม่เกิน 30 ที่อยู่
- Live search ทุกเชน

แบ็กเอนด์แคชคำตอบ 6.5 วินาที เพื่อลด CORS และจำกัดการเรียก API

## รันในเครื่อง

```bash
npm install
npm run dev
```

เปิด [http://127.0.0.1:3000](http://127.0.0.1:3000)

## ฟีเจอร์

- กรองเชน: ทุกเชน, Solana, Base, Ethereum, BSC, และอื่นๆ พร้อมจำนวนสดต่อเชน
- รีเฟรชอัตโนมัติ 10 วินาที / 30 วินาที / หยุดพัก
- เวลาอัปเดตล่าสุดเป็น Asia/Bangkok (UTC+7)
- ตัวกรองสภาพคล่อง แรงซื้อ และเหรียญร่วงแรง
- Watchlist ใน `localStorage`
- ป้ายความเสี่ยงภาษาไทย และลิงก์ DEX Screener / X / Bubblemaps ตามเชนที่รองรับ
