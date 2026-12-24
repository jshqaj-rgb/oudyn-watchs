import type { Metadata } from "next";
import { ContentPage } from "@/components/static/ContentPage";

export const metadata: Metadata = {
  title: "Terms",
  description: "Terms for enquiries and purchases from OUDYN WATCHS.",
};

export default function TermsPage() {
  return (
    <ContentPage
      eyebrow="Terms"
      title="Terms for a second-hand watch."
      intro="These terms describe how this website works today. Orders are submitted here as a request, confirmed by email, and paid only after the total and shipping charges are agreed in writing."
      sections={[
        {
          title: "About the seller",
          body: [
            "OUDYN WATCHS is an independent reseller of pre-owned watches, operating from Hong Kong and Guangzhou. Contact: studio@oudyn.com.",
            "Company registration details and the appointment address are provided before a purchase. OUDYN WATCHS is not affiliated with Rolex SA or any watch manufacturer.",
          ],
        },
        {
          title: "Orders are requests until confirmed",
          body: [
            "Prices, stock and specifications are indicative. Submitting the contact form or emailing us does not create an order and does not reserve a watch.",
            "Submitting the checkout form creates an order request, not a paid order. We check availability, confirm the total and send payment instructions by email. The sale is complete when payment is received and confirmed in writing. This website never asks for card details.",
          ],
        },
        {
          title: "Prices, currency and taxes",
          body: [
            "Prices are shown in USD. Shipping, insurance and import taxes are confirmed before dispatch. We do not describe a total as including duties or VAT unless that is stated in the written confirmation for that sale.",
          ],
        },
        {
          title: "Condition and photographs",
          body: [
            "Every watch is pre-owned unless expressly described otherwise. Condition, set contents and known faults are stated in the listing or condition report.",
            "A listing photograph may show the reference rather than the exact watch being sold. Current photographs of the actual watch are supplied on request before payment.",
          ],
        },
        {
          title: "Inspection and paperwork",
          body: [
            "Every watch we sell is guaranteed authentic. Our condition report records what we examined; it is an inspection record, not a manufacturer's certificate. Anything we could not verify is described as unverified.",
          ],
        },
        {
          title: "Payment, returns and warranty",
          body: [
            "Payment is arranged after the order request is confirmed by email, on the terms stated in that email. You may return a watch within 14 days of delivery for a full refund of the purchase price; contact us before returning it. Any warranty applies only if it is stated in the written confirmation for that specific watch. Statutory rights that cannot be excluded are unaffected.",
          ],
        },
        {
          title: "Trademarks and disputes",
          body: [
            "Manufacturer names and model references identify the watches and remain the property of their owners. OUDYN WATCHS does not claim any manufacturer endorsement.",
            "Questions about these terms can be sent to studio@oudyn.com. Nothing here limits a consumer's statutory right to bring a claim in an appropriate jurisdiction.",
          ],
        },
      ]}
    />
  );
}
