import OrderClient from "./order-client";

export const metadata = { title: "Your order · Amana" };

export default async function OrderPage(props: PageProps<"/o/[orderId]">) {
  const { orderId } = await props.params;
  return <OrderClient orderId={orderId} />;
}
