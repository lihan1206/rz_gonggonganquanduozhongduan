import {
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Typography,
  Upload,
  message
} from "antd";
import { DeleteOutlined, DownloadOutlined, EyeOutlined, PlusOutlined, ReloadOutlined, SearchOutlined, UploadOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs, { Dayjs } from "dayjs";
import { useMemo, useState } from "react";
import { z } from "zod";
import { apiClient } from "../../api/client";
import { AlarmItem, AlarmListResponse, UserInfo } from "../../api/types";

const { RangePicker } = DatePicker;

const typeOptions = [
  { label: "火灾险情", value: "fire" },
  { label: "治安纠纷", value: "fight" },
  { label: "摔倒求助", value: "fall" },
  { label: "可疑人员", value: "suspicious" },
  { label: "医疗急救", value: "medical" },
  { label: "其他事件", value: "other" }
];

const statusOptions = [
  { label: "待处理", value: "pending" },
  { label: "处理中", value: "processing" },
  { label: "已处理", value: "resolved" },
  { label: "已关闭", value: "closed" }
];

const createSchema = z.object({
  title: z.string().min(2, "标题至少 2 个字"),
  alarm_type: z.string().min(1, "请选择报警类型"),
  description: z.string().min(5, "请填写更详细的事件描述"),
  location: z.string().min(2, "请输入事发地点"),
  reporter_phone: z.string().regex(/^1\d{10}$/, "请输入正确的联系电话")
});

const updateSchema = z.object({
  status: z.string().min(1, "请选择处理状态"),
  assignee_id: z.number().nullable(),
  handler_note: z.string().max(500, "处理备注不能超过 500 字").nullable()
});

const statusColorMap: Record<string, string> = {
  pending: "gold",
  processing: "blue",
  resolved: "green",
  closed: "default"
};

const statusLabelMap: Record<string, string> = {
  pending: "待处理",
  processing: "处理中",
  resolved: "已处理",
  closed: "已关闭"
};

type Props = {
  user: UserInfo;
};

type Filters = {
  keyword?: string;
  alarm_type?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
};

export function AlarmsPage({ user }: Props) {
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<AlarmItem | null>(null);
  const [editing, setEditing] = useState<AlarmItem | null>(null);
  const [uploadFiles, setUploadFiles] = useState<any[]>([]);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [filterForm] = Form.useForm();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [filters, setFilters] = useState<Filters>({});
  const queryClient = useQueryClient();

  const { data: alarmResponse, isLoading } = useQuery({
    queryKey: ["alarms", page, pageSize, filters],
    queryFn: async () =>
      (
        await apiClient.get<AlarmListResponse>("/alarms", {
          params: { page, page_size: pageSize, ...filters }
        })
      ).data
  });

  const { data: admins } = useQuery({
    queryKey: ["admins"],
    queryFn: async () => (await apiClient.get("/users/admins")).data,
    enabled: user.role === "admin"
  });

  const createMutation = useMutation({
    mutationFn: async (values: any) => {
      const parsed = createSchema.safeParse(values);
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "表单校验失败");
      }
      const formData = new FormData();
      Object.entries(parsed.data).forEach(([key, value]) => formData.append(key, String(value)));
      uploadFiles.forEach((file) => formData.append("files", file.originFileObj));
      return apiClient.post("/alarms", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
    },
    onSuccess: () => {
      message.success("报警已提交，管理员将收到通知提醒");
      setCreateOpen(false);
      setUploadFiles([]);
      createForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ["alarms"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.detail ?? error.message ?? "报警提交失败");
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (values: any) => {
      if (!editing) return;
      const parsed = updateSchema.safeParse({
        ...values,
        assignee_id: values.assignee_id ?? null,
        handler_note: values.handler_note ?? null
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "处理表单校验失败");
      }
      return apiClient.put(`/alarms/${editing.id}`, parsed.data);
    },
    onSuccess: () => {
      message.success("报警单已更新，相关用户会收到通知");
      setEditing(null);
      editForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ["alarms"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.detail ?? error.message ?? "更新失败");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (alarmId: number) => apiClient.delete(`/alarms/${alarmId}`),
    onSuccess: () => {
      message.success("报警单已删除");
      queryClient.invalidateQueries({ queryKey: ["alarms"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.detail ?? "删除失败");
    }
  });

  const handleSearch = (values: { keyword?: string; alarm_type?: string; status?: string; date_range?: [Dayjs, Dayjs] }) => {
    setPage(1);
    setFilters({
      keyword: values.keyword || undefined,
      alarm_type: values.alarm_type || undefined,
      status: values.status || undefined,
      start_date: values.date_range?.[0]?.format("YYYY-MM-DD"),
      end_date: values.date_range?.[1]?.format("YYYY-MM-DD")
    });
  };

  const handleReset = () => {
    filterForm.resetFields();
    setPage(1);
    setFilters({});
  };

  const handleExport = async () => {
    try {
      const response = await apiClient.get("/alarms/export", {
        params: filters,
        responseType: "blob"
      });
      const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `报警记录导出_${dayjs().format("YYYYMMDD_HHmmss")}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
      message.success("Excel 导出成功");
    } catch {
      message.error("导出失败，请稍后重试");
    }
  };

  const columns = useMemo(
    () => [
      { title: "报警标题", dataIndex: "title" },
      {
        title: "报警类型",
        dataIndex: "alarm_type",
        render: (value: string) => typeOptions.find((item) => item.value === value)?.label ?? value
      },
      { title: "上报位置", dataIndex: "location", ellipsis: true },
      {
        title: "状态",
        dataIndex: "status",
        render: (value: string) => <Tag color={statusColorMap[value]}>{statusLabelMap[value]}</Tag>
      },
      {
        title: "时间",
        dataIndex: "created_at",
        render: (value: string) => dayjs(value).format("YYYY-MM-DD HH:mm")
      },
      {
        title: "操作",
        key: "actions",
        render: (_: unknown, record: AlarmItem) => (
          <Space wrap>
            <Button icon={<EyeOutlined />} onClick={() => setDetail(record)}>查看</Button>
            {user.role === "admin" && (
              <Button
                type="primary"
                ghost
                onClick={() => {
                  setEditing(record);
                  editForm.setFieldsValue({
                    status: record.status,
                    assignee_id: admins?.find((item: any) => item.name === record.assignee_name)?.id,
                    handler_note: record.handler_note
                  });
                }}
              >
                处理
              </Button>
            )}
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={() =>
                Modal.confirm({
                  title: "确认删除报警单",
                  content: (
                    <div>
                      <Typography.Paragraph style={{ marginBottom: 8 }}>
                        删除后将同步移除报警记录与附件，无法恢复。
                      </Typography.Paragraph>
                      <Typography.Text type="secondary">{record.title}</Typography.Text>
                    </div>
                  ),
                  okText: "确认删除",
                  okButtonProps: { danger: true },
                  cancelText: "取消",
                  centered: true,
                  onOk: () => deleteMutation.mutate(record.id)
                })
              }
            >
              删除
            </Button>
          </Space>
        )
      }
    ],
    [admins, deleteMutation, editForm, user.role]
  );

  return (
    <Space direction="vertical" size={20} style={{ width: "100%" }}>
      <Row gutter={[16, 16]} align="middle" justify="space-between">
        <Col>
          <Typography.Title level={2}>报警工单</Typography.Title>
          <Typography.Paragraph type="secondary">
            支持历史查询、分页筛选、站内通知联动与 Excel 导出。
          </Typography.Paragraph>
        </Col>
        <Col>
          <Space wrap>
            <Button icon={<DownloadOutlined />} onClick={handleExport}>导出 Excel</Button>
            <Button type="primary" icon={<PlusOutlined />} size="large" onClick={() => setCreateOpen(true)}>
              新建报警
            </Button>
          </Space>
        </Col>
      </Row>

      <Card>
        <Form form={filterForm} layout="vertical" onFinish={handleSearch}>
          <Row gutter={16}>
            <Col xs={24} md={8} lg={6}>
              <Form.Item label="关键词" name="keyword">
                <Input placeholder="搜索标题、地点或描述" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8} lg={4}>
              <Form.Item label="报警类型" name="alarm_type">
                <Select allowClear options={typeOptions} placeholder="全部类型" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8} lg={4}>
              <Form.Item label="处理状态" name="status">
                <Select allowClear options={statusOptions} placeholder="全部状态" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12} lg={6}>
              <Form.Item label="时间范围" name="date_range">
                <RangePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12} lg={4}>
              <Form.Item label="操作">
                <Space>
                  <Button htmlType="submit" type="primary" icon={<SearchOutlined />}>查询</Button>
                  <Button icon={<ReloadOutlined />} onClick={handleReset}>重置</Button>
                </Space>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Card>

      <Card>
        {isLoading ? (
          <Skeleton active paragraph={{ rows: 6 }} />
        ) : alarmResponse && alarmResponse.items.length > 0 ? (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={alarmResponse.items}
            scroll={{ x: 1100 }}
            pagination={{
              current: page,
              pageSize,
              total: alarmResponse.total,
              showSizeChanger: true,
              showTotal: (total) => `共 ${total} 条记录`,
              onChange: (nextPage, nextPageSize) => {
                setPage(nextPage);
                setPageSize(nextPageSize);
              }
            }}
          />
        ) : (
          <Empty description="暂无报警记录" />
        )}
      </Card>

      <Drawer title="报警详情" width={640} open={!!detail} onClose={() => setDetail(null)} destroyOnHidden>
        {detail && (
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <Descriptions bordered column={1}>
              <Descriptions.Item label="报警标题">{detail.title}</Descriptions.Item>
              <Descriptions.Item label="报警类型">
                {typeOptions.find((item) => item.value === detail.alarm_type)?.label}
              </Descriptions.Item>
              <Descriptions.Item label="上报地点">{detail.location}</Descriptions.Item>
              <Descriptions.Item label="联系电话">{detail.reporter_phone}</Descriptions.Item>
              <Descriptions.Item label="事件描述">{detail.description}</Descriptions.Item>
              <Descriptions.Item label="处理状态">
                <Tag color={statusColorMap[detail.status]}>{statusLabelMap[detail.status]}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="处置备注">{detail.handler_note || "暂无备注"}</Descriptions.Item>
            </Descriptions>
            <Card title="附件列表">
              {detail.attachments.length ? (
                <Space direction="vertical">
                  {detail.attachments.map((item) => (
                    <a key={item.id} href={item.url} target="_blank" rel="noreferrer">
                      {item.original_name}
                    </a>
                  ))}
                </Space>
              ) : (
                <Empty description="暂无附件" />
              )}
            </Card>
          </Space>
        )}
      </Drawer>

      <Modal
        title="新建报警"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        okText="提交报警"
        confirmLoading={createMutation.isPending}
        cancelText="取消"
        width={720}
        destroyOnHidden
      >
        <Form layout="vertical" form={createForm} onFinish={(values) => createMutation.mutate(values)}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="报警标题" name="title" rules={[{ required: true, message: "请输入报警标题" }]}>
                <Input placeholder="例如：小区地下车库冒烟" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="报警类型" name="alarm_type" rules={[{ required: true, message: "请选择报警类型" }]}>
                <Select options={typeOptions} placeholder="请选择报警类型" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="上报地点" name="location" rules={[{ required: true, message: "请输入事发地点" }]}>
            <Input placeholder="请输入详细地点" />
          </Form.Item>
          <Form.Item label="联系电话" name="reporter_phone" rules={[{ required: true, message: "请输入联系电话" }]}>
            <Input placeholder="请输入手机号" />
          </Form.Item>
          <Form.Item label="事件描述" name="description" rules={[{ required: true, message: "请填写事件描述" }]}>
            <Input.TextArea rows={5} placeholder="请描述现场情况、人数、风险等级等信息" />
          </Form.Item>
          <Form.Item label="现场附件">
            <Upload beforeUpload={() => false} multiple fileList={uploadFiles} onChange={({ fileList }) => setUploadFiles(fileList)}>
              <Button icon={<UploadOutlined />}>选择图片或视频文件</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="处理报警单"
        open={!!editing}
        onCancel={() => setEditing(null)}
        onOk={() => editForm.submit()}
        okText="保存处理结果"
        confirmLoading={updateMutation.isPending}
        cancelText="取消"
        width={640}
        destroyOnHidden
      >
        <Form layout="vertical" form={editForm} onFinish={(values) => updateMutation.mutate(values)}>
          <Form.Item label="处理状态" name="status" rules={[{ required: true, message: "请选择处理状态" }]}>
            <Select options={statusOptions} />
          </Form.Item>
          <Form.Item label="指派处置人员" name="assignee_id">
            <Select
              allowClear
              placeholder="请选择处置人员"
              options={(admins ?? []).map((item: any) => ({
                label: `${item.name}${item.department ? ` · ${item.department}` : ""}`,
                value: item.id
              }))}
            />
          </Form.Item>
          <Form.Item label="处理备注" name="handler_note">
            <Input.TextArea rows={4} placeholder="请输入处置动作、联动情况与结果说明" />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
