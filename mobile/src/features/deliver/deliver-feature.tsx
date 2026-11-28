import Ionicons from '@expo/vector-icons/Ionicons'
import { getBase58Decoder, signature as toSignature } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useCallback, useRef, useState } from 'react'
import { ActivityIndicator, Linking, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'
import {
  buildDeliveryTransaction,
  decodeQr,
  explorerTx,
  fetchOrder,
  fmtUsd,
  type ListingView,
  type OrderView,
  type QrPayload,
  reportSettled,
  sellerPayout,
  shortAddr,
} from './verityx-api'

type Phase = 'idle' | 'scanning' | 'loading' | 'review' | 'signing' | 'confirming' | 'done'

const BRAND = '#0B6B4F'
// Rent for payout token accounts the courier's wallet may need to create, plus fees.
const MIN_LAMPORTS = 10_000_000n

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between py-1">
      <Text className="text-base text-neutral-500 dark:text-neutral-400">{label}</Text>
      <Text className={`text-base text-neutral-900 dark:text-white ${strong ? 'font-bold' : 'font-medium'}`}>{value}</Text>
    </View>
  )
}

function Scanner({ onScanned, onCancel }: { onScanned: (text: string) => void; onCancel: () => void }) {
  const [permission, requestPermission] = useCameraPermissions()
  const handled = useRef(false)

  if (!permission) return <ActivityIndicator />
  if (!permission.granted) {
    return (
      <Card className="gap-3 p-5">
        <Card.Title className="text-lg font-bold">Camera access needed</Card.Title>
        <Card.Description>VerityX uses the camera only to scan the buyer&apos;s delivery QR.</Card.Description>
        <Button onPress={() => void requestPermission()}>Allow camera</Button>
      </Card>
    )
  }
  return (
    <View className="gap-3">
      <View className="aspect-square w-full overflow-hidden rounded-3xl bg-black">
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (handled.current) return
            handled.current = true
            onScanned(data)
          }}
        />
        <View pointerEvents="none" className="absolute inset-10 rounded-3xl border-4 border-white/80" />
      </View>
      <Button variant="secondary" onPress={onCancel}>
        Cancel
      </Button>
    </View>
  )
}

export function DeliverFeature() {
  const wallet = useMobileWallet()
  const { client } = useAppCluster()
  const { account, connect } = wallet
  const [phase, setPhase] = useState<Phase>('idle')
  const [qr, setQr] = useState<QrPayload | null>(null)
  const [order, setOrder] = useState<OrderView | null>(null)
  const [listing, setListing] = useState<ListingView>(null)
  const [sig, setSig] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reset = useCallback(() => {
    setPhase('idle')
    setQr(null)
    setOrder(null)
    setListing(null)
    setSig(null)
    setError(null)
  }, [])

  const onScanned = useCallback(async (text: string) => {
    const payload = decodeQr(text)
    if (!payload) {
      setError('That is not a VerityX delivery QR.')
      setPhase('idle')
      return
    }
    setQr(payload)
    setPhase('loading')
    try {
      const data = await fetchOrder(payload.o)
      setOrder(data.order)
      setListing(data.listing)
      setPhase('review')
    } catch (e) {
      setError(formatError(e))
      setPhase('idle')
    }
  }, [])

  async function confirmDelivery() {
    if (!account || !qr || !order) return
    setError(null)
    setPhase('signing')
    try {
      const { value: balance } = await client.rpc.getBalance(account.address, { commitment: 'confirmed' }).send()
      if (balance < MIN_LAMPORTS) {
        throw new Error('Your wallet needs about 0.01 devnet SOL to pay the network fee.')
      }
      const transaction = await buildDeliveryTransaction(order.orderId, qr, account.address)
      const slot = await client.rpc.getSlot({ commitment: 'confirmed' }).send()
      const signer = wallet.getTransactionSigner(account.address, slot)
      const [signatureBytes] = await signer.signAndSendTransactions([transaction])
      const signature = getBase58Decoder().decode(signatureBytes)
      setSig(signature)
      setPhase('confirming')

      for (let i = 0; i < 45; i++) {
        await new Promise((r) => setTimeout(r, 1500))
        const { value } = await client.rpc.getSignatureStatuses([toSignature(signature)]).send()
        const st = value[0]
        if (st?.err) throw new Error(`Transaction failed on-chain: ${JSON.stringify(st.err)}`)
        if (st?.confirmationStatus === 'confirmed' || st?.confirmationStatus === 'finalized') break
      }
      await reportSettled(order.orderId, signature).catch(() => {})
      setPhase('done')
    } catch (e) {
      setError(formatError(e))
      setPhase('review')
    }
  }

  if (!account) {
    return (
      <ShellUiPage centered>
        <View className="items-center gap-3">
          <View className="h-20 w-20 items-center justify-center rounded-3xl" style={{ backgroundColor: BRAND }}>
            <Ionicons name="shield-checkmark" size={40} color="white" />
          </View>
          <Text className="text-3xl font-bold text-neutral-900 dark:text-white">VerityX Courier</Text>
          <Text className="text-center text-base text-neutral-500 dark:text-neutral-400">
            Scan the buyer&apos;s delivery QR at the door. One Solana transaction pays the seller and pays you.
          </Text>
        </View>
        <WalletUiConnectButton connect={connect} size="lg">
          Connect wallet to start
        </WalletUiConnectButton>
      </ShellUiPage>
    )
  }

  return (
    <ShellUiPage>
      <View className="flex-row items-center justify-between">
        <Text className="text-2xl font-bold text-neutral-900 dark:text-white">Deliver</Text>
        <Text className="font-mono text-sm text-neutral-500">{shortAddr(account.address)}</Text>
      </View>

      {phase === 'idle' && (
        <Card className="gap-4 p-5">
          <Card.Title className="text-xl font-bold">Ready for a delivery</Card.Title>
          <Card.Description className="leading-relaxed">
            1. Let the buyer check the item.{'\n'}2. Scan the QR on their phone.{'\n'}3. Confirm — you&apos;re paid instantly.
          </Card.Description>
          <Button size="lg" onPress={() => setPhase('scanning')}>
            <Ionicons name="qr-code-outline" size={20} color="white" />
            <Button.Label>Scan delivery QR</Button.Label>
          </Button>
        </Card>
      )}

      {phase === 'scanning' && <Scanner onScanned={(t) => void onScanned(t)} onCancel={reset} />}

      {phase === 'loading' && (
        <View className="items-center gap-3 py-10">
          <ActivityIndicator size="large" color={BRAND} />
          <Text className="text-neutral-500">Loading order…</Text>
        </View>
      )}

      {(phase === 'review' || phase === 'signing' || phase === 'confirming') && order && (
        <Card className="gap-4 p-5">
          <View className="flex-row items-center justify-between gap-2">
            <Card.Title className="flex-1 text-xl font-bold" numberOfLines={1}>
              {listing?.title ?? 'Order'}
            </Card.Title>
            <Text className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              {order.status === 'funded' ? 'Protected' : order.status}
            </Text>
          </View>
          <View>
            <Row label="Held in escrow" value={fmtUsd(order.total)} />
            <Row label="Seller receives" value={fmtUsd(sellerPayout(order))} />
            <Row label="Courier fee" value={order.courier ? fmtUsd(order.courierFee) : 'to seller'} strong />
          </View>
          {order.courier && order.courier !== account.address && (
            <Text className="text-sm text-amber-700">
              The courier fee goes to the payout address set by the seller ({shortAddr(order.courier)}).
            </Text>
          )}
          {order.status === 'funded' ? (
            <Button size="lg" isDisabled={phase !== 'review'} onPress={() => void confirmDelivery()}>
              {phase !== 'review' && <ActivityIndicator color="white" />}
              <Button.Label>
                {phase === 'signing' ? 'Approve in your wallet…' : phase === 'confirming' ? 'Confirming on Solana…' : 'Confirm delivery'}
              </Button.Label>
            </Button>
          ) : (
            <Text className="text-base text-neutral-600">This order is {order.status} — nothing to confirm.</Text>
          )}
          {phase === 'review' && (
            <Button variant="ghost" onPress={reset}>
              Scan a different QR
            </Button>
          )}
        </Card>
      )}

      {phase === 'done' && order && sig && (
        <Card className="items-center gap-3 p-6">
          <Ionicons name="checkmark-circle" size={72} color={BRAND} />
          <Card.Title className="text-2xl font-bold">Delivered</Card.Title>
          <Text className="text-center text-base text-neutral-600 dark:text-neutral-300">
            Seller paid {fmtUsd(sellerPayout(order))}
            {order.courier && Number(order.courierFee) > 0 ? ` · Courier earned ${fmtUsd(order.courierFee)}` : ''}
          </Text>
          <Button variant="secondary" onPress={() => void Linking.openURL(explorerTx(sig))}>
            View transaction on Solana Explorer
          </Button>
          <Button onPress={reset}>Next delivery</Button>
        </Card>
      )}

      {error && (
        <Card className="border border-red-200 bg-red-50 p-4">
          <Text className="text-sm text-red-800">{error}</Text>
        </Card>
      )}
    </ShellUiPage>
  )
}
