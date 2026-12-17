export const faqs: { q: string; a: string }[] = [
  { q: 'Are your sarees handwoven?', a: 'Yes. Every saree and lehenga on HOTS is made with handloom or hand-finished techniques by weaving clusters in Kanchipuram, Varanasi, Chanderi, Bhubaneswar and Mysore. Small variations in weave and colour are part of the craft, not a defect.' },
  { q: 'How long does delivery take?', a: 'Orders are dispatched within 2 working days. Delivery usually takes 3–7 working days across India depending on your PIN code. You can check the expected date on any product page using the PIN code checker, and follow your parcel on the Track Your Order page.' },
  { q: 'What are the shipping charges?', a: 'Shipping is complimentary on orders above ₹2,999. Below that, a flat shipping fee of ₹99 applies. Cash on Delivery is available across India where the PIN code is serviceable.' },
  { q: 'Can I return or exchange a piece?', a: 'Yes, we accept returns within 7 days of delivery for unused pieces with original tags and packaging. Custom-stitched or altered pieces cannot be returned. See our Returns & Refunds policy for the full process.' },
  { q: 'How do I choose the right size for a lehenga?', a: 'Our lehengas are sized XS to XL. Please compare your bust, waist and hip measurements with the Size Guide, and allow a small margin for the blouse. If you are between sizes, we recommend the larger size and a tailored alteration.' },
  { q: 'How should I care for a silk saree?', a: 'Dry clean silk sarees only, and store them wrapped in a soft cotton cloth away from direct sunlight. Fold along a different line every few months to protect the zari. Each product page lists the care instructions for that specific fabric.' },
  { q: 'Do you offer Cash on Delivery?', a: 'Yes, Cash on Delivery is available on serviceable PIN codes when enabled. You can pay in cash or by UPI at your doorstep. Online payments by UPI, cards and netbanking are processed securely through Razorpay once enabled.' },
  { q: 'How can I contact HOTS?', a: 'You can write to us at hello@houseofsarees.in or call us on +91 98765 43210 (Monday to Saturday, 10 AM to 6 PM IST). You can also reach us on Instagram @houseofsarees.' },
]

export type PolicyId = 'shipping-policy' | 'returns' | 'privacy' | 'terms'

export const policies: Record<PolicyId, { title: string; updated: string; intro: string; sections: { heading: string; body: string[] }[] }> = {
  'shipping-policy': {
    title: 'Shipping Policy',
    updated: 'January 2026',
    intro: 'This policy explains how HOTS — House of the Sarees dispatches and delivers your orders within India.',
    sections: [
      { heading: 'Dispatch timelines', body: ['Orders are carefully checked, packed and dispatched within 2 working days of confirmation.', 'Hand-embroidered and customised pieces may take up to 5 working days to dispatch; we will inform you by email or phone if this applies to your order.'] },
      { heading: 'Delivery timeline', body: ['Standard delivery takes 3–7 working days after dispatch, depending on your PIN code.', 'Remote or non-serviceable PIN codes may take longer. Use the PIN code checker on the product page or the Track Your Order page for updates.'] },
      { heading: 'Shipping charges', body: ['Complimentary shipping applies to all orders above ₹2,999 after discounts.', 'For orders below that value, a flat shipping fee of ₹99 applies, shown at checkout.'] },
      { heading: 'Order tracking', body: ['Once dispatched, you can track your order on the Track Your Order page using your order ID and the email or phone used at checkout.', 'For Cash on Delivery orders, please keep the exact amount ready at the time of delivery.'] },
    ],
  },
  returns: {
    title: 'Return & Refund Policy',
    updated: 'January 2026',
    intro: 'We want you to love every drape. If something is not right, this policy explains how we will help.',
    sections: [
      { heading: '7-day return window', body: ['Return requests are accepted within 7 days of delivery.', 'The piece must be unused, unwashed, unaltered and returned with all original tags, packaging and accessories.'] },
      { heading: 'Non-returnable items', body: ['Custom-stitched, tailored or altered pieces cannot be returned or exchanged.', 'Pieces marked as final sale or purchased during clearance promotions are not eligible for return.', 'For hygiene reasons, pierced jewellery and similar accessories cannot be returned.'] },
      { heading: 'Exchange', body: ['If you need a different size or colour, we are happy to arrange an exchange, subject to stock availability.', 'Exchanges are processed once the returned piece reaches our studio and passes quality checks.'] },
      { heading: 'Refunds', body: ['Once approved, refunds are issued to the original payment method within 5–7 working days.', 'For Cash on Delivery orders, refunds are made by bank transfer to details you provide.', 'Any shipping charges paid are non-refundable unless the return is due to our error.'] },
      { heading: 'Damaged or wrong items', body: ['If you receive a damaged, defective or incorrect piece, please contact us within 48 hours of delivery with a short video or clear photographs.', 'We will arrange a free replacement or a full refund, including shipping charges.'] },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'January 2026',
    intro: 'This policy explains what information HOTS — House of the Sarees collects, how we use it and the choices you have.',
    sections: [
      { heading: 'Information we collect', body: ['Contact and delivery details you provide at checkout or in your account: name, email address, phone number and postal address.', 'Order details, including the pieces you buy, sizes, colours and payment method.', 'Wishlist, reviews and profile details you choose to save.', 'Basic technical information needed to keep the website secure and working.'] },
      { heading: 'How we use your information', body: ['To process orders, deliver your pieces, handle returns and provide customer support.', 'To send order updates and, if you subscribe, occasional newsletters. You can unsubscribe at any time.', 'To improve our collections and website experience.'] },
      { heading: 'Payments', body: ['Online payments are processed by our payment partner Razorpay. We do not store your card, UPI or bank credentials on our servers.'] },
      { heading: 'Sharing and retention', body: ['We do not sell your personal information. We share it only with service providers such as courier partners and payment processors, and where required by law.', 'We keep order records as long as needed for accounting and legal obligations.'] },
      { heading: 'Your choices', body: ['Contact us to request access, correction or deletion of your data.'] },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    updated: 'January 2026',
    intro: 'By using the HOTS — House of the Sarees website and placing an order, you agree to these terms.',
    sections: [
      { heading: 'Products and colour', body: ['We describe every piece as accurately as possible. Handwoven fabrics may have slight irregularities in weave, colour and finish, which are natural characteristics of handloom craft.', 'Product photographs are indicative; colours may appear slightly different depending on your screen.'] },
      { heading: 'Pricing', body: ['All prices are listed in Indian Rupees (INR) and include applicable taxes unless stated otherwise.', 'We reserve the right to correct pricing errors and to update prices and offers at any time before an order is confirmed.'] },
      { heading: 'Orders and payment', body: ['Placing an order is an offer to purchase. An order is confirmed once we accept it and send a confirmation.', 'We may cancel an order if the piece is unavailable, if the payment is not authorised, or if we suspect misuse.', 'Cash on Delivery and online payments through Razorpay are available as shown at checkout.'] },
      { heading: 'Shipping, returns and exchanges', body: ['Shipping, returns and exchanges are governed by our Shipping Policy and Return & Refund Policy, which form part of these terms.'] },
      { heading: 'Intellectual property', body: ['All content on this website, including text, images, logos and designs, belongs to HOTS — House of the Sarees and may not be reproduced without permission.'] },
      { heading: 'Governing law', body: ['These terms are governed by the laws of India. Disputes are subject to the jurisdiction of the courts in Jaipur, Rajasthan.'] },
    ],
  },
}

export const sizeGuide = {
  lehenga: {
    headers: ['Size', 'Bust (in)', 'Waist (in)', 'Hip (in)', 'Lehenga length (in)'],
    rows: [
      ['XS', '32', '26', '34', '42'],
      ['S', '34', '28', '36', '42'],
      ['M', '36', '30', '38', '43'],
      ['L', '38', '32', '40', '43'],
      ['XL', '40', '34', '42', '44'],
    ],
  },
  tips: [
    'Measure over light clothing, keeping the tape snug but not tight.',
    'Bust: measure around the fullest part of the bust.',
    'Waist: measure at the natural waist, just above the navel.',
    'Hip: measure around the fullest part of the hips.',
    'If you are between two sizes, choose the larger size and have it tailored.',
  ],
}
