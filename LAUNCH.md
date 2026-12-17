# HOTS launch checklist

## Deploy se pehle
1. Database ka backup lo.
2. Secret `ADMIN_PASSWORD` set karo (lamba aur alag password).
3. Razorpay live keys aur `RAZORPAY_WEBHOOK_SECRET` set karo, webhook banao (README).
4. Policies, return window, GSTIN, business naam aur address check karo (`src/data/pages.ts`).

## Deploy ke turant baad
1. `/admin` kholo aur password se sign in karo.
2. Asli products, photos, prices, stock aur hero videos daalo. Demo products, coupons, reviews aur testimonials hatao.
3. Admin → Overview par baaki items dekho.

## Real phone test
- Ek COD order aur ek chhota online order (baad me refund).
- Payment ke beech tab band karke dekho: order paid hona chahiye.
- WhatsApp button, order email, tracking, return request, video call form.
