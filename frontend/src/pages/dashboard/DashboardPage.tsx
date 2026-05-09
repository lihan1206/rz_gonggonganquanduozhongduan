import { useQuery } from "@tanstack/react-query";
import { Card, Col, Empty, Progress, Row, Skeleton, Space, Statistic, Table, Tag, Typography } from "antd";
import ReactECharts from "echarts-for-react";
import dayjs from "dayjs";
import { apiClient } from "../../api/client";
import { DashboardData } from "../../api/types";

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

const typeLabelMap: Record<string, string> = {
  fire: "火灾险情",
  fight: "治安纠纷",
  fall: "摔倒求助",
  suspicious: "可疑人员",
  medical: "医疗急救",
  other: "其他事件"
};

export function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => (await apiClient.get<DashboardData>("/alarms/dashboard")).data
  });

  if (isLoading) {
    return <Skeleton active paragraph={{ rows: 10 }} />;
  }

  if (!data) {
    return <Empty description="暂无看板数据" />;
  }

  const closedRate = data.stats.total ? Math.round(((data.stats.resolved + data.stats.closed) / data.stats.total) * 100) : 0;

  return (
    <Space direction="vertical" size={20} style={{ width: "100%" }}>
      <div>
        <Typography.Title level={2}>总览看板</Typography.Title>
        <Typography.Paragraph type="secondary">
          为管理员提供态势总览、重点待办、人员负载和近期趋势分析。
        </Typography.Paragraph>
      </div>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}><Card><Statistic title="报警总量" value={data.stats.total} /></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card><Statistic title="待处理" value={data.stats.pending} valueStyle={{ color: "#d48806" }} /></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card><Statistic title="处理中" value={data.stats.processing} valueStyle={{ color: "#1677ff" }} /></Card></Col>
        <Col xs={24} sm={12} xl={6}>
          <Card>
            <Statistic title="闭环率" value={closedRate} suffix="%" valueStyle={{ color: "#389e0d" }} />
            <Progress percent={closedRate} showInfo={false} strokeColor="#389e0d" />
          </Card>
        </Col>
      </Row>
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={14}>
          <Card title="近 7 日报警趋势">
            <ReactECharts
              style={{ height: 320 }}
              option={{
                tooltip: { trigger: "axis" },
                xAxis: { type: "category", data: data.daily_trend.map((item) => dayjs(item.date).format("MM-DD")) },
                yAxis: { type: "value", minInterval: 1 },
                series: [{ type: "line", smooth: true, areaStyle: {}, data: data.daily_trend.map((item) => item.count), color: "#1f6feb" }]
              }}
            />
          </Card>
        </Col>
        <Col xs={24} xl={10}>
          <Card title="类型分布">
            <ReactECharts
              style={{ height: 320 }}
              option={{
                tooltip: { trigger: "item" },
                series: [{ type: "pie", radius: ["42%", "72%"], data: data.type_distribution.map((item) => ({ value: item.count, name: typeLabelMap[item.alarm_type] ?? item.alarm_type })) }]
              }}
            />
          </Card>
        </Col>
      </Row>
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={13}>
          <Card title="重点待办优先队列">
            <Table
              rowKey="id"
              pagination={false}
              dataSource={data.priority_queue}
              columns={[
                { title: "事件", dataIndex: "title" },
                {
                  title: "类型",
                  dataIndex: "alarm_type",
                  render: (value: string) => typeLabelMap[value] ?? value
                },
                {
                  title: "状态",
                  dataIndex: "status",
                  render: (value: string) => <Tag color={statusColorMap[value]}>{statusLabelMap[value]}</Tag>
                },
                { title: "优先级", dataIndex: "priority_score", render: (value: number) => <Tag color={value >= 80 ? "red" : value >= 60 ? "orange" : "blue"}>{value}</Tag> }
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} xl={11}>
          <Card title="处置人员负载">
            <Table
              rowKey="name"
              pagination={false}
              dataSource={data.assignee_load}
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
                { title: "已处理", dataIndex: "resolved_count" }
              ]}
            />
          </Card>
        </Col>
      </Row>
      <Card title="最新报警">
        <Table
          rowKey="id"
          pagination={false}
          dataSource={data.recent_alarms}
          columns={[
            { title: "标题", dataIndex: "title" },
            {
              title: "类型",
              dataIndex: "alarm_type",
              render: (value: string) => typeLabelMap[value] ?? value
            },
            {
              title: "状态",
              dataIndex: "status",
              render: (value: string) => <Tag color={statusColorMap[value]}>{statusLabelMap[value]}</Tag>
            },
            {
              title: "上报时间",
              dataIndex: "created_at",
              render: (value: string) => dayjs(value).format("MM-DD HH:mm")
            }
          ]}
        />
      </Card>
    </Space>
  );
}
