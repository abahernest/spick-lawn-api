export interface PaystackTransactionInitResponse {
  status: boolean;
  message: string;
  data: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

export interface PaystackWebhookEvent {
  event: string;
  data: {
    id: number;
    reference: string;
    amount: number;
    status: string;
    metadata: {
      bookingId: string;
      customerId: string;
    };
    authorization: {
      authorization_code: string;
      channel: string;
    };
  };
}

export interface PaystackTransactionVerifyResponse {
  status: boolean;
  message: string;
  data: {
    id: number;
    reference: string;
    amount: number;
    status: string;
    metadata: {
      bookingId: string;
      customerId: string;
    };
    authorization: {
      authorization_code: string;
      channel: string;
    };
  };
}
