import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config/env';

/** Parameters for the order confirmation email */
export interface OrderEmailParams {
  userName: string;
  userEmail: string;
  cartList: unknown[];
  address: string;
  cartTotal: number;
  orderId: string;
  orderDate: string;
  singleOrderProduct: unknown;
}

/** Payload for push/in-app notification */
export interface NotificationPayload {
  channel: string;
  event: string;
  message: {
    orderId?: string;
    message: string;
    type: number;
  };
}

/**
 * Sends an order confirmation email via Supabase Edge Function.
 * Called after a successful order is placed.
 */
export async function sendOrderEmail(
  userName: string,
  userEmail: string,
  cartList: unknown[],
  address: string,
  cartTotal: number,
  orderId: string,
  orderDate: string,
  singleOrderProduct: unknown
): Promise<void> {
  const payload: OrderEmailParams = {
    userName,
    userEmail,
    cartList,
    address,
    cartTotal,
    orderId,
    orderDate,
    singleOrderProduct,
  };

  try {
    await fetch(`${SUPABASE_URL}/functions/v1/clever-function`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
  }
}

/**
 * Sends a push/in-app notification via Supabase Edge Function.
 * Used for real-time user alerts (order placed, status update, etc.).
 */
export async function sendNotification(payload: NotificationPayload): Promise<void> {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/smart-endpoint`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
    } else {
    }
  } catch (err) {
  }
}
