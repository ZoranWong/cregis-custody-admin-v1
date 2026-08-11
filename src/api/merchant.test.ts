import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchMerchants } from "@/api/merchant";
import * as requestModule from "@/api/request";

vi.mock("@/api/request", () => ({
  apiRequest: vi.fn(),
}));

const mockedApiRequest = vi.mocked(requestModule).apiRequest as ReturnType<typeof vi.fn>;

describe("merchant API adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the standard POST page query envelope for merchant pagination", async () => {
    mockedApiRequest.mockResolvedValue({
      records: [],
      total: 0,
      pageNum: 1,
      pageSize: 10,
      pages: 0,
    });

    await fetchMerchants({
      pageNum: 2,
      pageSize: 20,
      view: "ALL",
      status: "ACTIVE",
      merchantType: "REGULATED_VASP",
      watchBucket: "",
      keyword: "atlas",
      sortFields: "updateTime_d",
    });

    expect(mockedApiRequest).toHaveBeenCalledWith("/api/v1/admin/merchants/page", {
      method: "POST",
      body: {
        pageIndex: 2,
        pageSize: 20,
        sortFields: "updateTime_d",
        queryList: [
          { key: "view", oper: "=", value: "ALL", join: "and" },
          { key: "status", oper: "=", value: "ACTIVE", join: "and" },
          { key: "merchantType", oper: "=", value: "REGULATED_VASP", join: "and" },
          { key: "keyword", oper: ":", value: "atlas", join: "and" },
        ],
      },
    });
  });
});
