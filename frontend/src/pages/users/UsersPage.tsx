import { useQuery } from "@tanstack/react-query";
import { Card, Col, Empty, Row, Skeleton, Space, Statistic, Table, Tag, Typography } from "antd";
import { apiClient } from "../../api/client";
import { UserDirectoryItem, UserOverview } from "../../api/types";

export function UsersPage() {
  const { data: overview, isLoading: loadingOverview } = useQuery({
    queryKey: ["user-overview"],
    queryFn: async () => (await apiClient.get<UserOverview>("/users/overview")).data
  });

  const { data: directory, isLoading: loadingDirectory } = useQuery({
    queryKey: ["user-directory"],
    queryFn: async () => (await apiClient.get<UserDirectoryItem[]>("/users/directory")).data
  });

  if (loadingOverview || loadingDirectory) {
    return <Skeleton active paragraph={{ rows: 8 }} />;
  }

  if (!overview || !directory) {
    return <Empty description="暂无用户数据" />;
  }

  return (
    <Space direction="vertical" size={20} style={{ width: "100%" }}>
      <div>
        <Typography.Title level={2}>后台用户与处置中心</Typography.Title>
        <Typography.Paragraph type="secondary">
          查看用户规模、管理员负载、最新注册人员和完整用户台账。
        </Typography.Paragraph>
      </div>
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}><Card><Statistic title="用户总数" value={overview.total_users} /></Card></Col>
        <Col xs={24} md={8}><Card><Statistic title="管理员人数" value={overview.admin_count} valueStyle={{ color: "#1677ff" }} /></Card></Col>
        <Col xs={24} md={8}><Card><Statistic title="普通用户人数" value={overview.citizen_count} valueStyle={{ color: "#52c41a" }} /></Card></Col>
      </Row>
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={12}>
          <Card title="处置人员负载排行">
            <Table
              rowKey="id"
              pagination={false}
              dataSource={overview.workload_rank}
              columns={[
                {
                  title: "人员",
                  dataIndex: "name",
                  render: (_: string, record) => (
                    <Space direction="vertical" size={0}>
                      <Typography.Text strong>{record.name}</Typography.Text>
                      <Typography.Text type="secondary">{record.department || "未设置部门"}</Typography.Text>
                    </Space>
                  )
                },
                { title: "处理中", dataIndex: "processing_count" },
                { title: "已处理", dataIndex: "resolved_count" },
                { title: "累计指派", dataIndex: "assigned_total" }
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} xl={12}>
          <Card title="最新用户">
            <Table
              rowKey="id"
              pagination={false}
              dataSource={overview.recent_users}
              columns={[
                { title: "姓名", dataIndex: "name" },
                { title: "手机号", dataIndex: "phone" },
                {
                  title: "角色",
                  dataIndex: "role",
                  render: (value: string) => <Tag color={value === "admin" ? "blue" : "green"}>{value === "admin" ? "管理员" : "普通用户"}</Tag>
                },
                { title: "所属部门", dataIndex: "department", render: (value: string | null) => value || "未设置" }
              ]}
            />
          </Card>
        </Col>
      </Row>
      <Card title="完整用户台账">
        <Table
          rowKey="id"
          dataSource={directory}
          columns={[
            { title: "姓名", dataIndex: "name" },
            { title: "手机号", dataIndex: "phone" },
            {
              title: "角色",
              dataIndex: "role",
              render: (value: string) => <Tag color={value === "admin" ? "blue" : "green"}>{value === "admin" ? "管理员" : "普通用户"}</Tag>
            },
            { title: "所属部门", dataIndex: "department", render: (value: string | null) => value || "未设置" }
          ]}
          pagination={{ pageSize: 8, showSizeChanger: false }}
        />
      </Card>
    </Space>
  );
}
