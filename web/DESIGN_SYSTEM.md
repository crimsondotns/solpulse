# Sniper design system — "Fintech สว่างสะอาด"

ค่าทั้งหมดอยู่ใน [src/styles/tokens.css](src/styles/tokens.css) ส่วน [tailwind.config.js](tailwind.config.js) แค่ตั้งชื่อ class ให้ token เท่านั้น ถ้าจะเปลี่ยนหน้าตาแอป ให้แก้ที่ token ไม่ต้องแก้ใน component

## แนวคิด

- พื้นขาว สว่าง อ่านง่ายสำหรับทั้งทีมและคนที่ถูกแชร์มาดู (ใช้งานในห้องที่มีแสงปกติ)
- สิ่งที่สำคัญที่สุดคือสัญญาณสด: หน้า Live Feed เปิดด้วยแถบ **Signals now** บอกว่าตอนนี้เหรียญไหนผ่านเกณฑ์
- **Threshold rail**: ในคอลัมน์ 1m change มีแถบสั้นวิ่งเข้าหาขีดเกณฑ์ของกลยุทธ์ที่ต่ำที่สุด ข้ามขีดแล้วแถวกลายเป็น Signal (สีน้ำเงิน)
- ราคาที่ขยับจะมีพื้นเขียว/แดงจาง ๆ วาบแล้วหายไป
- บอกเสมอว่าเป็น **Paper trading** (ชิปสถานะบนแถบด้านบน)

## กติกา

1. ห้ามเขียนสีเป็น hex หรือขนาดเป็น px ลงใน class ตรงๆ ให้ใช้ชื่อ token ในตารางด้านล่าง
2. component ใช้ได้เฉพาะ `--sn-sys-*` ส่วน `--sn-ref-*` เป็นค่าดิบไว้ให้ sys อ้างถึงเท่านั้น
3. สีเก็บเป็นตัวเลข RGB สามช่อง จึงใส่ความโปร่งแสงได้ เช่น `bg-success-mark/15` (ใช้ระดับ /5, /10, /15, /20 … ตามสเกลของ Tailwind; `/12` ใช้ไม่ได้)
4. แผง (`.sn-panel`) ใช้เส้นขอบอย่างเดียว ไม่มีเงา เงาใช้เฉพาะของที่ลอยอยู่ (drawer, ปุ่มสวิตช์)
5. สีสถานะที่เป็น "ข้อความ" ใช้ `success` / `alert` / `danger` (เข้มพอสำหรับอ่านบนพื้นขาว) ส่วนจุด แถบ และพื้นจางใช้ `*-mark`

## โครงสร้าง 3 ชั้น

```
--sn-ref-*  ค่าดิบ      --sn-ref-cobalt-600: 36 76 230
    ↓
--sn-sys-*  ความหมาย    --sn-sys-color-accent: var(--sn-ref-cobalt-600)
    ↓
Tailwind    class       bg-accent, bg-accent/15, border-accent/20
```

โครงสร้างนี้ยืมแนวมาจาก YouTube (`--yt-ref` → `--yt-sys` → component) ชื่อบทบาทสีตั้งตามแนว Material 3 ที่ Google Flow ใช้ ส่วนค่าสีเป็นของแอปนี้เอง

## สี

| Class | บทบาท | ค่า |
|---|---|---|
| `bg-canvas`, `bg-surface` | พื้นหน้า แผง ช่องกรอก | `#ffffff` |
| `bg-surface-sunken` | หัวตาราง แถบ footer | `#f8f9fb` |
| `bg-surface-raised` | พื้นที่ถูกเลือก, avatar, skeleton | `#f2f4f7` |
| `bg-surface-hover` | hover แถวและปุ่ม | `#f8f9fb` |
| `border-line` | ขอบแผง เส้นแบ่ง | `#e7eaef` |
| `border-line-strong` | ขอบช่องกรอก (3.3:1) | `#8790a0` |
| `*-overlay/NN` | หมึกโปร่งแสง ใช้ /4 ถึง /12 | `#0b0e13` |
| `bg-scrim/30` | ฉากหลังของ drawer | `#0b0e13` |
| `text-fg-strong` | หัวข้อ ตัวเลขใหญ่ | `#0b0e13` |
| `text-fg-primary` | ข้อความหลัก | `#1c212b` |
| `text-fg-secondary` | ข้อความรอง (7.6:1) | `#4a5262` |
| `text-fg-tertiary` | label, placeholder (5.1:1) | `#636c7c` |
| `bg-ink` | ปุ่มหลัก (New strategy, Save) | `#0b0e13` |
| `accent` | Signal, แท็บที่เลือก, focus, สวิตช์ | `#244ce6` |
| `text-accent-fg` / `bg-accent-tint` | ข้อความบนพื้นน้ำเงินจาง / แถบ Signals now | `#1b3aba` / `#ecf1ff` |
| `text-success` / `bg-success-mark` | ราคาขึ้น, Live, Triggered | `#057a46` / `#12b76a` |
| `text-alert` / `bg-alert-mark` | Warming, ยังไม่ตั้งค่า | `#a15404` / `#f79009` |
| `text-danger` / `bg-danger-mark` | ราคาลง, ข้อผิดพลาด | `#c42018` / `#f04438` |

ข้อความทุกสีผ่าน contrast 4.5:1 บนพื้นขาว

## ตัวอักษร

ฟอนต์ **Geist** (ติดตั้งจาก `@fontsource-variable/geist` ไฟล์อยู่ในโปรเจกต์ ไม่โหลดจากเว็บ) ตัวเลขใช้ `tabular-nums` เสมอ

| Class | ขนาด / ระยะบรรทัด | ใช้กับ |
|---|---|---|
| `text-micro` | 11 / 14 | ป้าย Triggered / Rejected |
| `text-caption` | 12 / 16 | หัวตาราง (คู่กับ `uppercase tracking-sn-label`), chip |
| `text-body-s` | 13 / 18 | ข้อความรองในตาราง |
| `text-body-m` | 14 / 20 | ข้อความทั่วไป ตัวเลขในตาราง ปุ่ม |
| `text-body-l` | 15 / 22 | คำอธิบายใต้หัวข้อหน้า |
| `text-title-s` | 17 / 24 | หัวข้อแผง (Signals now) |
| `text-title-m` | 20 / 28 | % ในการ์ด Signal |
| `text-headline` | 28 / 34, −0.03em | ตัวเลข KPI |
| `text-display` | 40 / 44, −0.03em | หัวข้อหน้า |

## ขนาดและมุมโค้ง

| Class | ค่า | ใช้กับ |
|---|---|---|
| `rounded-condensed` | 4px | kbd |
| `rounded-snug` | 6px | ปุ่มไอคอน |
| `rounded-compact` | 8px | ช่องกรอก ปุ่ม |
| `rounded-cozy` | 10px | การ์ดเล็ก แถว Signal |
| `rounded-comfortable` | 12px | แผง |
| `rounded-pill` | 999px | chip สถานะเท่านั้น |
| `h-action-compact` / `h-action` / `h-action-prominent` | 32 / 40 / 48px | ความสูงปุ่ม |
| `max-w-content` | 1320px | ความกว้างสูงสุดของเนื้อหา |

## เงา, focus, motion

- `shadow-lift`: เงานุ่มสำหรับปุ่มสวิตช์ / ของเล็กที่ลอย
- `shadow-float`: drawer
- `shadow-focus` และ `:focus-visible` ใช้กรอบน้ำเงิน accent
- Easing: `ease-standard`, `ease-emphasized` (exponential ease-out 0.16,1,0.3,1), `ease-decelerate`
- Duration: `duration-fast` 120ms, `duration-base` 200ms, `duration-slow` 700ms (ใช้กับการวาบของราคาและ rail)
- ถ้าเปิด `prefers-reduced-motion` ทุก duration เป็น 0 และจุด Live หยุดเต้น
