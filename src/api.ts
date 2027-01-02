import axios from "axios";
import type {
    AdminUser,
    Dashboard,
    InventoryLog,
    Order,
    Page,
    Product,
    ReviewInfo,
    Status,
} from "./types";

const TOKEN = "neopuff-admin-token";
export const getToken = () => sessionStorage.getItem(TOKEN);
export const setToken = (token: string) => sessionStorage.setItem(TOKEN, token);
export const clearToken = () => sessionStorage.removeItem(TOKEN);

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
    timeout: 20000,
});
api.interceptors.request.use((config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && getToken()) {
            clearToken();
            window.dispatchEvent(new Event("admin-session-expired"));
        }
        return Promise.reject(error);
    },
);
export const errorMessage = (error: unknown): string => {
    if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;
        if (Array.isArray(message)) return message.join("；");
        if (typeof message === "string") return message;
        if (error.response?.status === 401) return "登录已失效，请重新登录";
        if (error.response?.status === 403) return "当前账号没有管理员权限";
        if (error.response?.status === 404)
            return "接口不存在或记录已删除，请检查后端补丁";
        return error.response
            ? `请求失败（${error.response.status}）`
            : "连接后端失败，请检查 3001 端口和 Vite 代理";
    }
    return error instanceof Error ? error.message : "操作失败，请稍后重试";
};
export async function login(phone: string, password: string) {
    const { data } = await api.post<{ access_token: string; user: AdminUser }>(
        "/users/login",
        { phone, password },
    );
    if (data.user?.role !== "ADMIN" || !data.access_token)
        throw new Error("仅管理员账号可以登录");
    setToken(data.access_token);
    try {
        return await getMe();
    } catch (error) {
        clearToken();
        throw error;
    }
}
export const getMe = async () => (await api.get<AdminUser>("/admin/me")).data;
export const getDashboard = async () =>
    (await api.get<Dashboard>("/admin/dashboard")).data;
export const getOrders = async (
    page: number,
    limit: number,
    status?: Status,
    keyword?: string,
    dispatchStatus?: "WAITING" | "SUBMITTED",
) =>
    (
        await api.get<Page<Order>>("/admin/orders", {
            params: { page, limit, status, keyword, dispatchStatus },
        })
    ).data;
export const getOrder = async (id: string) =>
    (await api.get<Order>(`/admin/orders/${encodeURIComponent(id)}`)).data;
export const getReviewInfo = async (id: string) =>
    (
        await api.get<ReviewInfo>(
            `/admin/orders/${encodeURIComponent(id)}/review`,
        )
    ).data;
export const getProof = async (id: string) =>
    (
        await api.get<Blob>(
            `/admin/orders/${encodeURIComponent(id)}/payment-proof`,
            { responseType: "blob" },
        )
    ).data;
export const approve = async (id: string) =>
    (
        await api.post<Order>(
            `/admin/orders/${encodeURIComponent(id)}/confirm-payment`,
        )
    ).data;
export const ship = async (
    id: string,
    shippingCompany: string,
    trackingNo: string,
) =>
    (
        await api.post<Order>(`/admin/orders/${encodeURIComponent(id)}/ship`, {
            shippingCompany,
            trackingNo,
        })
    ).data;
export const getProducts = async (
    page: number,
    limit: number,
    q: string,
    low = false,
    brandId?: string,
) =>
    (
        await api.get<Page<Product>>("/admin/products", {
            params: {
                page,
                limit,
                q,
                low: low ? "true" : undefined,
                brandId: brandId || undefined,
            },
        })
    ).data;
export const createProduct = async (data: unknown) =>
    (await api.post<Product>("/admin/products", data)).data;
export const updateProduct = async (id: string, data: unknown) =>
    (await api.put<Product>(`/admin/products/${encodeURIComponent(id)}`, data))
        .data;
export const adjustStock = async (
    id: string,
    quantity: number,
    remark: string,
) =>
    (
        await api.post(`/admin/inventory/${encodeURIComponent(id)}/adjust`, {
            quantity,
            remark,
        })
    ).data;
export const getLogs = async (page: number, limit: number) =>
    (
        await api.get<Page<InventoryLog>>("/admin/inventory/logs", {
            params: { page, limit },
        })
    ).data;

import type {
    PaymentConfig,
    PaymentOperationLog,
    PaymentMethod,
    PaymentChannel,
} from "./types";

// 获取支付配置
export const getPaymentConfig = async () =>
    (await api.get<PaymentConfig>("/admin/payment/config")).data;

// 上传收款二维码
export const uploadPaymentQrcode = async (file: File) => {
    const formData = new FormData();

    formData.append("qrcode", file);

    return (await api.put<PaymentConfig>("/admin/payment/qrcode", formData))
        .data;
};

// 紧急停止收款
export const stopPayment = async (reason: string) =>
    (await api.post<PaymentConfig>("/admin/payment/stop", { reason })).data;

// 恢复收款
export const resumePayment = async (version: number) =>
    (await api.post<PaymentConfig>("/admin/payment/resume", { version })).data;

// 获取支付操作日志
export const getPaymentLogs = async (page = 1, limit = 20) =>
    (
        await api.get<Page<PaymentOperationLog>>("/admin/payment/logs", {
            params: {
                page,
                limit,
            },
        })
    ).data;


// 上传指定支付渠道的收款二维码
export const uploadPaymentChannelQrcode = async (
    method: PaymentMethod,
    file: File,
) => {
    const formData = new FormData();

    formData.append("qrcode", file);

    return (
        await api.put<PaymentChannel>(
            `/admin/payment/channels/${method}/qrcode`,
            formData,
        )
    ).data;
};

// 独立停用支付渠道
export const stopPaymentChannel = async (
    method: PaymentMethod,
    reason: string,
) =>
    (
        await api.post<PaymentChannel>(
            `/admin/payment/channels/${method}/stop`,
            { reason },
        )
    ).data;

// 独立启用支付渠道
export const resumePaymentChannel = async (
    method: PaymentMethod,
    version: number,
) =>
    (
        await api.post<PaymentChannel>(
            `/admin/payment/channels/${method}/resume`,
            { version },
        )
    ).data;


// 提交代发仓库
export const submitDispatch = async (
    id: string,
    warehouse: string,
) =>
    (
        await api.post<Order>(
            `/admin/orders/${encodeURIComponent(id)}/dispatch`,
            { warehouse },
        )
    ).data;

export interface AdminLogistics {
    status: "success" | "empty" | "unavailable";
    latest: {
        time: string;
        description: string;
    } | null;
    queriedAt: string;
    stale: boolean;
}

export interface AfterSaleEvidence {
    id: string;
    originalName: string;
    mimeType: string;
    size: number;
}

export interface AdminAfterSale {
    evidence?: AfterSaleEvidence[];
    id: string;
    orderId: string;
    reason: string;
    description: string;
    status: "PENDING" | "PROCESSING" | "RESOLVED" | "REJECTED";
    reply: string | null;
    createdAt: string;
    updatedAt: string;
    order: Order;
}

export const getAdminLogistics = async (id: string) =>
    (
        await api.get<AdminLogistics>(
            `/admin/orders/${encodeURIComponent(id)}/logistics`
        )
    ).data;

export const getAfterSales = async (page = 1) =>
    (
        await api.get<Page<AdminAfterSale>>(
            "/admin/after-sales",
            { params: { page } }
        )
    ).data;

export const handleAfterSale = async (
    id: string,
    status: "PROCESSING" | "RESOLVED" | "REJECTED",
    reply: string,
) =>
    (
        await api.patch(
            `/admin/after-sales/${encodeURIComponent(id)}`,
            { status, reply }
        )
    ).data;


export async function getAfterSaleEvidence(id: string) {
    const { data } = await api.get<Blob>(
        `/admin/after-sales/evidence/${encodeURIComponent(id)}`,
        {
            responseType: "blob",
            timeout: 120000,
        }
    );

    return data;
}


import type { Brand } from "./types";

export const getBrands = async () =>
    (await api.get<Brand[]>("/brand/admin")).data;

export const createBrand = async (data: Partial<Brand>) =>
    (await api.post<Brand>("/brand", data)).data;

export const updateBrand = async (
    id: string,
    data: Partial<Brand>
) =>
    (await api.put<Brand>(
        `/brand/${encodeURIComponent(id)}`, data
    )).data;

export const deleteBrand = async (id: string) =>
    (await api.delete(
        `/brand/${encodeURIComponent(id)}`
    )).data;
