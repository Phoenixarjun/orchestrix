'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MapPin,
  Wallet,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { useCartHydration } from '@/features/cart/store/cartStore';
import { useToast } from '@/components/toast/ToastProvider';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/Input';
import {
  fetchUserAddresses,
  fetchWalletBalance,
  submitCheckout,
  generateIdempotencyKey,
  createFundRequest,
  type AddressResponse,
  type WalletResponse,
} from '@/features/checkout/api/checkout.api';

export default function CheckoutPage() {
  const router = useRouter();
  const { isAuthenticated, token, user, isHydrated: authHydrated } = useAuthHydration();
  const { items, subtotal, clearCart, isHydrated: cartHydrated } = useCartHydration();
  const { showToast } = useToast();

  const [addresses, setAddresses] = useState<AddressResponse[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [wallet, setWallet] = useState<WalletResponse | null>(null);
  const [isLoadingAddresses, setIsLoadingAddresses] = useState(true);
  const [isLoadingWallet, setIsLoadingWallet] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showRequestFundsModal, setShowRequestFundsModal] = useState(false);
  const [requestAmount, setRequestAmount] = useState<string>('');
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);

  const TAX_RATE = 0.08;
  const estimatedTax = subtotal * TAX_RATE;
  const finalTotal = subtotal + estimatedTax;
  const deficit = finalTotal - (wallet?.balance ?? 0);
  const hasInsufficientFunds = wallet ? wallet.balance < finalTotal : true;
  const canPlaceOrder = selectedAddressId && !hasInsufficientFunds && items.length > 0 && !isProcessing;

  useEffect(() => {
    if (!authHydrated) return;

    if (!isAuthenticated) {
      router.push('/login?redirect=/checkout');
      return;
    }
  }, [authHydrated, isAuthenticated, router]);

  useEffect(() => {
    const loadCheckoutData = async () => {
      if (!token || !user) return;

      setIsLoadingAddresses(true);
      setIsLoadingWallet(true);

      const [addressesData, walletData] = await Promise.all([
        fetchUserAddresses(token),
        fetchWalletBalance(token, user.id),
      ]);

      setAddresses(addressesData);
      
      const defaultAddress = addressesData.find(a => a.isDefault) || addressesData[0];
      if (defaultAddress) {
        setSelectedAddressId(defaultAddress.id);
      }

      setWallet(walletData);
      setIsLoadingAddresses(false);
      setIsLoadingWallet(false);
    };

    loadCheckoutData();
  }, [token, user]);

  const handlePlaceOrder = async () => {
    if (!canPlaceOrder || !token || !selectedAddressId) return;

    setIsProcessing(true);

    const idempotencyKey = generateIdempotencyKey();
    const result = await submitCheckout(token, idempotencyKey, {
      addressId: selectedAddressId,
    });

    if (result.success && result.order) {
      await clearCart();
      showToast('Order placed successfully!', 'success');
      router.push(`/order-confirmation/${result.order.id}`);
    } else {
      setIsProcessing(false);
      showToast(result.message || 'Checkout failed. Please try again.', 'error');
    }
  };

  const handleSubmitFundRequest = async () => {
    if (!token || !requestAmount || isSubmittingRequest) return;

    const amount = parseFloat(requestAmount);
    if (isNaN(amount) || amount <= 0) {
      showToast('Please enter a valid amount', 'error');
      return;
    }

    setIsSubmittingRequest(true);
    const result = await createFundRequest(token, amount);

    if (result) {
      showToast('Fund request submitted successfully!', 'success');
      setShowRequestFundsModal(false);
      setRequestAmount('');
    } else {
      showToast('Failed to submit fund request', 'error');
    }
    setIsSubmittingRequest(false);
  };

  const openRequestFundsModal = () => {
    setRequestAmount(deficit > 0 ? deficit.toFixed(2) : '');
    setShowRequestFundsModal(true);
  };

  const selectedAddress = addresses.find(a => a.id === selectedAddressId);

  if (!authHydrated || !cartHydrated) {
    return (
      <div className="flex flex-col min-h-screen bg-bg-surface">
        <main className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
        </main>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col min-h-screen bg-bg-surface">
        <main className="flex-1 w-full max-w-screen-xl mx-auto px-4 md:px-8 py-8">
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
            <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center mb-6">
              <ShoppingBag className="h-12 w-12 text-muted-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">Your cart is empty</h1>
            <p className="text-muted-foreground mb-6 max-w-md">
              Add some items to your cart before checking out.
            </p>
            <Button asChild className="bg-brand-accent hover:bg-brand-primary">
              <Link href="/products">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Continue Shopping
              </Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-bg-surface">
      <main className="flex-1 w-full max-w-screen-xl mx-auto px-4 md:px-8 py-8">
        <div className="flex items-center gap-4 mb-8">
          <Link 
            href="/cart" 
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Cart
          </Link>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            Checkout
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-card rounded-xl border border-border p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-brand-primary/10">
                  <MapPin className="h-5 w-5 text-brand-primary" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Shipping Address</h2>
                  <p className="text-sm text-muted-foreground">Select your delivery address</p>
                </div>
              </div>

              {isLoadingAddresses ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : addresses.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground mb-4">No addresses found</p>
                  <Button asChild variant="outline" className="bg-brand-accent hover:bg-brand-primary text-white">
                    <Link href="/profile">
                      Add Address in Profile
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {addresses.map((address) => (
                    <button
                      key={address.id}
                      onClick={() => setSelectedAddressId(address.id)}
                      className={`w-full text-left p-4 rounded-xl border transition-all ${
                        selectedAddressId === address.id
                          ? 'border-brand-accent bg-brand-accent/5 ring-2 ring-brand-accent/20'
                          : 'border-border hover:border-muted-foreground/30'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`mt-1 p-1.5 rounded-md ${
                          selectedAddressId === address.id ? 'bg-brand-accent text-white' : 'bg-muted text-muted-foreground'
                        }`}>
                          <MapPin className="h-4 w-4" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-foreground">
                              {address.street}
                            </span>
                            {address.isDefault && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-brand-accent/10 text-brand-accent font-medium">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            {address.city}, {address.state} {address.zipCode}
                          </p>
                        </div>
                        {selectedAddressId === address.id && (
                          <CheckCircle2 className="h-5 w-5 text-brand-accent" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-card rounded-xl border border-border p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-brand-primary/10">
                  <Wallet className="h-5 w-5 text-brand-primary" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Payment Method</h2>
                  <p className="text-sm text-muted-foreground">Pay with your wallet balance</p>
                </div>
              </div>

              {isLoadingWallet ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className={`p-4 rounded-xl border ${
                  hasInsufficientFunds 
                    ? 'border-destructive/30 bg-destructive/5' 
                    : 'border-success/30 bg-success/5'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${
                        hasInsufficientFunds ? 'bg-destructive/10' : 'bg-success/10'
                      }`}>
                        <CreditCard className={`h-5 w-5 ${
                          hasInsufficientFunds ? 'text-destructive' : 'text-success'
                        }`} />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">Wallet Balance</p>
                        <p className={`text-2xl font-bold ${
                          hasInsufficientFunds ? 'text-destructive' : 'text-success'
                        }`}>
                          ${(wallet?.balance ?? 0).toFixed(2)}
                        </p>
                      </div>
                    </div>
                    {hasInsufficientFunds ? (
                      <div className="flex flex-col items-start gap-2">
                        <div className="flex items-center gap-2 text-destructive">
                          <AlertCircle className="h-5 w-5" />
                          <span className="text-sm font-medium">Insufficient funds</span>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={openRequestFundsModal}
                          className="text-brand-accent border-brand-accent hover:bg-brand-accent/10"
                        >
                          Request Funds
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-success">
                        <CheckCircle2 className="h-5 w-5" />
                        <span className="text-sm font-medium">Sufficient balance</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 pt-4 border-t border-border/30">
                    <p className="text-sm text-muted-foreground">
                      Order Total: <span className="font-semibold text-foreground">${finalTotal.toFixed(2)}</span>
                      {hasInsufficientFunds && (
                        <span className="text-destructive ml-2">
                          (Need ${(finalTotal - (wallet?.balance ?? 0)).toFixed(2)} more)
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="bg-card rounded-xl border border-border p-6 sticky top-24">
              <h2 className="text-lg font-semibold text-foreground mb-6">Order Summary</h2>

              <div className="space-y-4 max-h-64 overflow-y-auto mb-6">
                {items.map((item) => (
                  <div key={item.productId} className="flex gap-3">
                    <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-muted border border-border flex-shrink-0">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.name || 'Product'}
                          fill
                          className="object-cover"
                          sizes="56px"
                        />
                      ) : (
                        <div className="flex items-center justify-center w-full h-full">
                          <ShoppingBag className="h-5 w-5 text-muted-foreground/50" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{item.name || 'Unknown Product'}</p>
                      <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                      <p className="text-sm font-semibold text-foreground">
                        ${((item.price ?? 0) * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3 pt-4 border-t border-border">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="text-foreground font-medium">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Estimated Tax (8%)</span>
                  <span className="text-foreground font-medium">${estimatedTax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-border">
                  <span className="font-semibold text-foreground">Total</span>
                  <span className="text-xl font-bold text-foreground">${finalTotal.toFixed(2)}</span>
                </div>
              </div>

              <Button
                onClick={handlePlaceOrder}
                disabled={!canPlaceOrder}
                className="w-full h-12 mt-6 text-base font-bold bg-brand-accent hover:bg-brand-primary transition-colors disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Processing...
                  </>
                ) : !selectedAddressId ? (
                  'Select Shipping Address'
                ) : hasInsufficientFunds ? (
                  'Insufficient Funds'
                ) : (
                  'Place Order'
                )}
              </Button>

              <div className="mt-6 pt-6 border-t border-border">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-success" />
                  <span>Secure checkout powered by Orchestrix</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
                  <ShieldCheck className="h-4 w-4 text-success" />
                  <span>Your payment information is encrypted</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Dialog open={showRequestFundsModal} onOpenChange={setShowRequestFundsModal}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Request Funds</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <p className="text-sm text-muted-foreground">
                Your wallet balance is insufficient for this order. Request additional funds to complete your purchase.
              </p>
              <div>
                <label className="text-sm font-medium mb-2 block">Amount to Request</label>
                <Input
                  type="number"
                  value={requestAmount}
                  onChange={(e) => setRequestAmount(e.target.value)}
                  placeholder="Enter amount"
                  min="0"
                  step="0.01"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  Deficit: ${deficit > 0 ? deficit.toFixed(2) : '0.00'}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowRequestFundsModal(false)}>Cancel</Button>
              <Button 
                onClick={handleSubmitFundRequest} 
                disabled={isSubmittingRequest}
                className="bg-brand-accent hover:bg-brand-primary"
              >
                {isSubmittingRequest ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Submit Request
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
