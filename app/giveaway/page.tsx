import { redirect } from "next/navigation";

/** Retired giveaway URL: send existing links to the current website packages. */
export default function GiveawayPage(): never {
  redirect("/packages");
}
