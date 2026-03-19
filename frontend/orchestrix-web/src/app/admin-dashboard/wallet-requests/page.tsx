'use client';

import { useState, useEffect } from 'react';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { useToast } from '@/components/toast/ToastProvider';
import { fetchPendingFundRequests, approveFundRequest, rejectFundRequest, type FundRequestResponse } from '@/features/checkout/api/checkout.api';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/Button';
import { Loader2, X, Check } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/Input';

export default function WalletRequestsPage() {
  const { token, isHydrated } = useAuthHydration();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<FundRequestResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<FundRequestResponse | null>(null);
  const [approvedAmount, setApprovedAmount] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (isHydrated && token) {
      loadRequests();
    }
  }, [isHydrated, token]);

  const loadRequests = async () => {
    if (!token) return;
    setIsLoading(true);
    const data = await fetchPendingFundRequests(token);
    setRequests(data);
    setIsLoading(false);
  };

  const handleReject = async (requestId: string) => {
    if (!token || isProcessing) return;
    setIsProcessing(true);
    const result = await rejectFundRequest(token, requestId);
    if (result) {
      setRequests(prev => prev.filter(r => r.id !== requestId));
      showToast('Fund request rejected', 'success');
    } else {
      showToast('Failed to reject request', 'error');
    }
    setIsProcessing(false);
  };

  const handleOpenApprove = (request: FundRequestResponse) => {
    setSelectedRequest(request);
    setApprovedAmount(request.requestedAmount.toString());
    setApproveModalOpen(true);
  };

  const handleApprove = async () => {
    if (!token || !selectedRequest || isProcessing) return;
    setIsProcessing(true);
    const amount = parseFloat(approvedAmount);
    const result = await approveFundRequest(token, selectedRequest.id, isNaN(amount) ? undefined : amount);
    if (result) {
      setRequests(prev => prev.filter(r => r.id !== selectedRequest.id));
      showToast('Fund request approved', 'success');
      setApproveModalOpen(false);
    } else {
      showToast('Failed to approve request', 'error');
    }
    setIsProcessing(false);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Wallet Fund Requests</h1>
      {requests.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          No pending fund requests
        </div>
      ) : (
        <div className="rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User ID</TableHead>
                <TableHead>Requested Amount</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="font-medium">{request.customerId}</TableCell>
                  <TableCell>${request.requestedAmount.toFixed(2)}</TableCell>
                  <TableCell>{formatDate(request.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleReject(request.id)}
                        disabled={isProcessing}
                        className="text-destructive hover:text-destructive"
                      >
                        <X className="h-4 w-4 mr-1" />
                        Decline
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => handleOpenApprove(request)}
                        disabled={isProcessing}
                        className="bg-brand-accent hover:bg-brand-primary"
                      >
                        <Check className="h-4 w-4 mr-1" />
                        Review
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={approveModalOpen} onOpenChange={setApproveModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review Fund Request</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <p className="text-sm text-muted-foreground mb-1">User ID</p>
              <p className="font-medium">{selectedRequest?.customerId}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-1">Original Requested Amount</p>
              <p className="font-medium">${selectedRequest?.requestedAmount.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground mb-2">Approved Amount</p>
              <Input
                type="number"
                value={approvedAmount}
                onChange={(e) => setApprovedAmount(e.target.value)}
                placeholder="Enter approved amount"
                min="0"
                step="0.01"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveModalOpen(false)}>Cancel</Button>
            <Button onClick={handleApprove} disabled={isProcessing} className="bg-brand-accent hover:bg-brand-primary">
              {isProcessing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Confirm Approval
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}