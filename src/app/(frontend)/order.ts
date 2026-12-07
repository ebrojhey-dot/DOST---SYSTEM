'use server'

import { revalidatePath } from 'next/cache'
import { appAuth } from '@/lib/app-auth'
import { createOrderRequest } from '@/lib/db'

export async function requestOrder(
  productId: number,
  _previous: { message: string; success: boolean },
  form: FormData,
) {
  const destination = String(form.get('destination') ?? '').trim()
  const quantity = Number(form.get('quantity'))
  if (
    !destination ||
    destination.length > 180 ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 99
  ) {
    return { message: 'Enter a delivery destination and a quantity from 1 to 99.', success: false }
  }

  try {
    const user = await appAuth.currentUser()
    if (!user) return { message: 'Please log in before requesting an order.', success: false }

    const record = await createOrderRequest({
      customerId: user.id,
      email: user.email,
      productId,
      destination,
      quantity,
    })

    revalidatePath('/account')
    revalidatePath('/admin')

    return {
      message: `Order synced to Admin Portal! Reference: ${record.reference}${
        record.suggestedHubName ? ` · Suggested hub: ${record.suggestedHubName}` : ''
      }.`,
      success: true,
    }
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'We could not submit your request. Check that the listing is still available and try again.'
    return { message, success: false }
  }
}
