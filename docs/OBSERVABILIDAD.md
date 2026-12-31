# Observabilidad de Divider en Amazon CloudWatch

Divider publica métricas de negocio desde el servidor Node mediante **CloudWatch Embedded Metric Format (EMF)** y se complementa con las métricas nativas de Amplify Gen 3 (`AWS/AmplifyGen3`).

## Cómo funciona sin costo extra

- En Amplify Gen 3, el stream de logs `runtime` (`stdout` / `stderr` del servidor Node) se entrega al **100% sin sampling** a CloudWatch Logs.
- Cada vez que el servidor procesa una lectura de boleta, invoca Amazon Bedrock o cierra una salida, escribe una línea JSON en formato EMF en `stdout` (`server/metrics.ts`). CloudWatch Logs extrae automáticamente las métricas en el namespace `Divider/App` sin llamadas `PutMetricData` desde el request path.
- **Presupuesto de capa gratuita**: el catálogo propio está limitado por constante y prueba unitaria a **máximo 10 métricas propias** (`MAX_CUSTOM_METRICS = 10`). Actualmente se emiten **6 métricas** bajo una única dimensión fija (`Environment`), lo que mantiene la cardinalidad controlada dentro de la capa gratuita de CloudWatch.

## Catálogo de métricas propias (`Divider/App`)

| Métrica | Unidad | Cuándo se emite | Qué mide |
|---|---|---|---|
| `ReceiptsParsed` | `Count` | `POST /api/receipts/:billId/:slot/:photoId/parse` | Cantidad de boletas leídas por el OCR |
| `ReceiptParseSeconds` | `Seconds` | `POST /api/receipts/:billId/:slot/:photoId/parse` | Segundos que tardó la lectura de la boleta |
| `ReceiptsBalancedWithoutEdit` | `Count` | `POST /api/receipts/:billId/:slot/:photoId/parse` | `1` si la boleta cuadró al primer intento (`parse_ok`), `0` si requirió corrección |
| `BedrockInputTokens` | `Count` | OCR de boletas y resumen para compartir | Tokens de entrada consumidos en Amazon Bedrock |
| `BedrockOutputTokens` | `Count` | OCR de boletas y resumen para compartir | Tokens de salida consumidos en Amazon Bedrock |
| `BillsClosed` | `Count` | `POST /api/data/rpc/close_bill` exitoso | Cantidad de salidas cerradas |

> Las líneas EMF nunca incluyen fotos, nombres de personas, ítems ni datos bancarios.

## Consultar logs y métricas desde CLI

```bash
# Logs de runtime (incluye líneas EMF de negocio)
aws amplifygen3 logs get -e production --since 3h --filter "Divider/App"

# Logs de errores 5xx del sitio y backend
aws amplifygen3 logs get --log-type access -e production --since 3h --filter '{ $.status_code >= 500 }'
```

Antes de crear el dashboard y la alarma en AWS, reemplaza `<REGION>`, `<APP_NAME>`, `<ENV_NAME>`, `<BACKEND_BRANCH>` y opcionalmente `<SNS_TOPIC_ARN>` con los valores reales de tu entorno (obtenibles con `aws cloudwatch list-metrics --namespace AWS/AmplifyGen3 --metric-name Web5xxErrors --region <REGION>`).

## Dashboard de CloudWatch (JSON)

Guarda el bloque siguiente como `dashboard.json` y créalo después en AWS con:

```bash
aws cloudwatch put-dashboard \
  --region <REGION> \
  --dashboard-name divider-observabilidad \
  --dashboard-body file://dashboard.json
```

```json
{
  "widgets": [
    {
      "type": "metric",
      "x": 0,
      "y": 0,
      "width": 12,
      "height": 6,
      "properties": {
        "title": "Boletas leídas y cuadradas sin corregir",
        "region": "<REGION>",
        "stat": "Sum",
        "period": 300,
        "view": "timeSeries",
        "metrics": [
          ["Divider/App", "ReceiptsParsed", "Environment", "<ENV_NAME>", { "label": "Boletas leídas" }],
          [".", "ReceiptsBalancedWithoutEdit", ".", ".", { "label": "Cuadran sin corregir" }],
          [".", "BillsClosed", ".", ".", { "label": "Salidas cerradas" }]
        ]
      }
    },
    {
      "type": "metric",
      "x": 12,
      "y": 0,
      "width": 12,
      "height": 6,
      "properties": {
        "title": "Segundos de lectura de boleta",
        "region": "<REGION>",
        "stat": "Average",
        "period": 300,
        "view": "timeSeries",
        "metrics": [
          ["Divider/App", "ReceiptParseSeconds", "Environment", "<ENV_NAME>", { "stat": "Average", "label": "Promedio (s)" }],
          ["...", { "stat": "p95", "label": "p95 (s)" }]
        ]
      }
    },
    {
      "type": "metric",
      "x": 0,
      "y": 6,
      "width": 12,
      "height": 6,
      "properties": {
        "title": "Tokens de Amazon Bedrock",
        "region": "<REGION>",
        "stat": "Sum",
        "period": 300,
        "view": "timeSeries",
        "metrics": [
          ["Divider/App", "BedrockInputTokens", "Environment", "<ENV_NAME>", { "label": "Input tokens" }],
          [".", "BedrockOutputTokens", ".", ".", { "label": "Output tokens" }]
        ]
      }
    },
    {
      "type": "metric",
      "x": 12,
      "y": 6,
      "width": 12,
      "height": 6,
      "properties": {
        "title": "Errores 5xx y tráfico Amplify Gen 3",
        "region": "<REGION>",
        "stat": "Sum",
        "period": 300,
        "view": "timeSeries",
        "metrics": [
          ["AWS/AmplifyGen3", "Web5xxErrors", "AppName", "<APP_NAME>", "EnvironmentName", "<ENV_NAME>", { "label": "Web 5xx" }],
          [".", "Backend5xxErrors", "AppName", "<APP_NAME>", "EnvironmentName", "<ENV_NAME>", "Branch", "<BACKEND_BRANCH>", { "label": "Backend 5xx" }],
          [".", "WebRequests", "AppName", "<APP_NAME>", "EnvironmentName", "<ENV_NAME>", { "yAxis": "right", "label": "Web requests" }],
          [".", "BackendRequests", "AppName", "<APP_NAME>", "EnvironmentName", "<ENV_NAME>", "Branch", "<BACKEND_BRANCH>", { "yAxis": "right", "label": "Backend requests" }]
        ]
      }
    }
  ]
}
```

## Alarma de errores 5xx (JSON)

En Amplify Gen 3, los minutos sin errores no emiten dato en `Web5xxErrors` ni `Backend5xxErrors`, por lo que `TreatMissingData` se fija en `"notBreaching"` para evitar falsas alarmas.

Guarda el bloque siguiente como `alarm-5xx.json` y créala después en AWS con:

```bash
aws cloudwatch put-metric-alarm \
  --region <REGION> \
  --cli-input-json file://alarm-5xx.json
```

```json
{
  "AlarmName": "divider-5xx-errors",
  "AlarmDescription": "Dispara si el sitio o el backend de Divider registran 3 o más errores 5xx en 5 minutos.",
  "ComparisonOperator": "GreaterThanOrEqualToThreshold",
  "EvaluationPeriods": 1,
  "DatapointsToAlarm": 1,
  "Threshold": 3,
  "TreatMissingData": "notBreaching",
  "Metrics": [
    {
      "Id": "web5xx",
      "MetricStat": {
        "Metric": {
          "Namespace": "AWS/AmplifyGen3",
          "MetricName": "Web5xxErrors",
          "Dimensions": [
            { "Name": "AppName", "Value": "<APP_NAME>" },
            { "Name": "EnvironmentName", "Value": "<ENV_NAME>" }
          ]
        },
        "Period": 300,
        "Stat": "Sum"
      },
      "ReturnData": false
    },
    {
      "Id": "backend5xx",
      "MetricStat": {
        "Metric": {
          "Namespace": "AWS/AmplifyGen3",
          "MetricName": "Backend5xxErrors",
          "Dimensions": [
            { "Name": "AppName", "Value": "<APP_NAME>" },
            { "Name": "EnvironmentName", "Value": "<ENV_NAME>" },
            { "Name": "Branch", "Value": "<BACKEND_BRANCH>" }
          ]
        },
        "Period": 300,
        "Stat": "Sum"
      },
      "ReturnData": false
    },
    {
      "Id": "total5xx",
      "Expression": "FILL(web5xx, 0) + FILL(backend5xx, 0)",
      "Label": "Errores 5xx totales",
      "ReturnData": true
    }
  ]
}
```
