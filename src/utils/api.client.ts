import { APIRequestContext, APIResponse } from '@playwright/test';
import { RegisterUserPayload } from './user.factory';

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  is_location_offer?: boolean;
  is_rental?: boolean;
  in_stock?: boolean;
}

export interface PaginatedResponse<T> {
  current_page: number;
  data: T[];
  per_page: number;
  total: number;
  last_page: number;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface InvoiceLine {
  id: string;
  product_id: string;
  unit_price: number;
  quantity: number;
}

export interface PdfStatus {
  status: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  invoice_date: string;
  total: number;
  invoicelines?: InvoiceLine[];
}

export class ToolshopApiClient {
  private readonly apiUrl: string;

  constructor(
    private readonly request: APIRequestContext,
    apiUrl = process.env.API_URL ?? 'https://api.practicesoftwaretesting.com'
  ) {
    this.apiUrl = apiUrl.replace(/\/+$/, '');
  }

  async getProducts(params?: Record<string, string | number>): Promise<APIResponse> {
    const query = params
      ? `?${new URLSearchParams(
          Object.entries(params).map(([k, v]) => [k, String(v)])
        ).toString()}`
      : '';
    return this.request.get(`${this.apiUrl}/products${query}`);
  }

  async searchProducts(query: string): Promise<APIResponse> {
    return this.request.get(
      `${this.apiUrl}/products/search?q=${encodeURIComponent(query)}`
    );
  }

  async getProductById(productId: string): Promise<APIResponse> {
    return this.request.get(`${this.apiUrl}/products/${encodeURIComponent(productId)}`);
  }

  async registerUser(payload: RegisterUserPayload): Promise<APIResponse> {
    return this.request.post(`${this.apiUrl}/users/register`, {
      data: payload,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  async login(email: string, password: string): Promise<APIResponse> {
    return this.request.post(`${this.apiUrl}/users/login`, {
      data: { email, password },
      headers: { 'Content-Type': 'application/json' },
    });
  }

  async getInvoices(accessToken?: string): Promise<APIResponse> {
    const headers: Record<string, string> = {};
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
    return this.request.get(`${this.apiUrl}/invoices`, { headers });
  }

  async getInvoiceById(invoiceId: string, accessToken: string): Promise<APIResponse> {
    return this.request.get(
      `${this.apiUrl}/invoices/${encodeURIComponent(invoiceId)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
  }

  async getInvoicePdfStatus(invoiceNumber: string, accessToken: string): Promise<APIResponse> {
    return this.request.get(
      `${this.apiUrl}/invoices/${encodeURIComponent(invoiceNumber)}/download-pdf-status`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
  }

  async downloadInvoicePdf(invoiceNumber: string, accessToken: string): Promise<APIResponse> {
    return this.request.get(
      `${this.apiUrl}/invoices/${encodeURIComponent(invoiceNumber)}/download-pdf`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
  }
}
