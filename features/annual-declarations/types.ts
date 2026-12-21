export interface AnnualDeclarationItem {
  procedureId: number;
  saleItemId: number;
  saleId: number;
  taxpayerId: number;
  rfc: string;
  legalName: string;
  email: string | null;
  fiscalYear: number;
  purchasedAt: string;
  amount: number;
  planName: string;
  accountantUserId: string | null;
  accountantName: string | null;
  statusId: number;
  status: string;
  documentUrl: string | null;
  completedAt: string | null;
  notes: string | null;
}

export interface PagedAnnualDeclarations {
  items: AnnualDeclarationItem[];
  total: number;
  skip: number;
  take: number;
}

export interface PresentAnnualResult {
  procedureId: number;
  statusId: number;
  status: string;
  completedAt: string | null;
  documentUrl: string | null;
  notes: string | null;
}

export interface AnnualDeclarationsError {
  statusCode: number;
  message: string;
}

export interface AnnualDeclarationsQuery {
  year?: number;
  statusId?: number;
  accountantUserId?: string;
  search?: string;
  skip?: number;
  take?: number;
}
