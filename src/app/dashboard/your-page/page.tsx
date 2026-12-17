import { PageEditor } from "@/components/PageEditor";
import { StellarAddressForm } from "@/components/StellarAddressForm";
import { listCatalog } from "@/lib/catalog";
import { treatMap } from "@/lib/pageView";
import { getCreatorByUser } from "@/lib/creators";
import { currentUserId } from "@/lib/session";
import { getStellarAddress } from "@/lib/stellarAddress";

export default async function YourPage() {
  const userId = (await currentUserId())!;
  const creator = (await getCreatorByUser(userId))!;
  const treats = treatMap(await listCatalog());
  return (
    <>
      <PageEditor creator={creator} treats={treats} />
      <StellarAddressForm initial={(await getStellarAddress(userId)) ?? ""} />
    </>
  );
}
