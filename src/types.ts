export type Status =
    | "UNPAID"
    | "TOBEVERIFIED"
    | "PENDING"
    | "SHIPPING"
    | "COMPLETED"
    | "CANCELLED";
export const statusLabels: Record<Status, string> = {
    UNPAID: "待付款",
    TOBEVERIFIED: "待核验",
    PENDING: "待发货",
    SHIPPING: "待收货",
    COMPLETED: "已完成",
    CANCELLED: "已取消",
};
export const statusColors: Record<Status, string> = {
    UNPAID: "default",
    TOBEVERIFIED: "gold",
    PENDING: "blue",
    SHIPPING: "processing",
    COMPLETED: "success",
    CANCELLED: "default",
};
export interface AdminUser {
    id: string;
    username: string;
    phone: string;
    role: "ADMIN" | "STANDARD";
}
export interface OrderItem {
    id: string;
    productName: string;
    productId: string | null;
    productImage: string;
    quantity: number;
    unitPrice: string;
    subtotal: string;
    flavor?: string | null;
}
export interface Order {
    id: string;
    orderNo: string;
    userId: string;
    status: Status;
    payableAmount: string;
    currency: string;
    receiverName: string | null;
    receiverPhone: string | null;
    receiverAddress: string | null;
    remark: string | null;
    transactionNo?: string | null;
    paymentSubmittedAt?: string | null;
    trackingNo: string | null;
    shippingCompany: string | null;

    dispatchWarehouse?: string | null;

    dispatchSubmittedAt?: string | null;

    dispatchSubmittedBy?: string | null;
    createdAt: string;
    items: OrderItem[];
}
export interface ReviewInfo {
    transactionNo: string | null;
    paymentSubmittedAt: string | null;
    hasProof: boolean;
}
export interface Product {
    brandId?: string | null;
    brand?: Brand | null;
    id: string;
    title: string;
    description: string;
    type: string;
    srcUrl: string;
    videoUrl: string;
    gallery: string[];
    price: number;
    rating: number;
    state: number;
    specs?: { label: string; value: string }[] | null;
    flavor?: { name: string; value: string }[] | null;
    discount?: unknown;
    stock: number;
    updatedAt: string;
}
export interface InventoryLog {
    id: string;
    productId: string;
    productTitle: string;
    operatorId: string;
    quantity: number;
    beforeStock: number;
    afterStock: number;
    remark: string;
    createdAt: string;
}
export interface Page<T> {
    items: T[];
    total: number;
    page: number;
    limit: number;
}
export interface Dashboard {
    statuses: Partial<Record<Status, number>>;
    productCount: number;
    lowStock: number;
    totalStock: number;
}
export const formatMoney = (value: string | number, currency = "CNY") =>
    new Intl.NumberFormat("zh-CN", { style: "currency", currency }).format(
        Number(value),
    );
export const formatDate = (value?: string | null) =>
    value ? new Date(value).toLocaleString("zh-CN", { hour12: false }) : "—";


export type PaymentMethod = "WECHAT" | "ALIPAY";

export interface PaymentChannel {
    id: string;
    paymentMethod: PaymentMethod;
    enabled: boolean;
    hasQrcode: boolean;
    qrcode: string | null;
    suspendReason: string | null;
    version: number;
    updatedBy: string | null;
    updatedAt: string;
}

export interface PaymentConfig {
    globalEnabled: boolean;
    channels: PaymentChannel[];

    id: string;
    enabled: boolean;
    paymentMethod: string;
    hasQrcode: boolean;
    qrcode: string | null;
    suspendReason: string | null;
    version: number;
    updatedBy: string | null;
    updatedAt: string;
    createdAt: string;
}

export interface PaymentOperationLog {
    id: string;
    action: "UPDATE_QRCODE" | "STOP_PAYMENT" | "RESUME_PAYMENT";

    operatorId: string;
    operatorName: string | null;
    reason: string | null;

    beforeData: Record<string, unknown> | null;
    afterData: Record<string, unknown> | null;

    createdAt: string;
}


export interface Brand {
    id: string;
    name: string;
    nameEn?: string | null;
    logoUrl?: string | null;
    enabled: boolean;
    sort: number;
    productCount?: number;
}
