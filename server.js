import express from "express";
import cors from "cors";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  ScanCommand,
  PutCommand,
  DeleteCommand,
  BatchWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import dotenv from "dotenv";
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// AWS SDK v3 config
const client = new DynamoDBClient({
  region: "ap-southeast-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
}); // change region if needed
const ddbDocClient = DynamoDBDocumentClient.from(client);

// Get all tasks
app.get("/tasks", async (req, res) => {
  try {
    const data = await ddbDocClient.send(
      new ScanCommand({ TableName: "Tasks" })
    );
    res.json(data.Items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add or update a task
app.post("/tasks", async (req, res) => {
  try {
    await ddbDocClient.send(
      new PutCommand({
        TableName: "Tasks",
        Item: req.body,
      })
    );
    res.json({ message: "Task saved" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/tasks/batch", async (req, res) => {
  const tasks = req.body;

  if (!Array.isArray(tasks)) {
    return res
      .status(400)
      .json({ error: "Request body must be an array of tasks" });
  }

  try {
    const putRequests = tasks.map((task) => ({
      PutRequest: {
        Item: {
          ...task,
          id: String(task.id), // make sure ID is string
        },
      },
    }));

    const params = {
      RequestItems: {
        Tasks: putRequests,
      },
    };

    const result = await ddbDocClient.send(new BatchWriteCommand(params));

    if (
      result.UnprocessedItems &&
      Object.keys(result.UnprocessedItems).length > 0
    ) {
      return res.status(207).json({
        message: "Some tasks could not be processed",
        unprocessed: result.UnprocessedItems,
      });
    }

    res.json({ message: "Tasks created successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a task
app.delete("/tasks/:id", async (req, res) => {
  try {
    await ddbDocClient.send(
      new DeleteCommand({
        TableName: "Tasks",
        Key: { id: req.params.id },
      })
    );
    res.json({ message: "Task deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(3000, () => console.log("Server running on port 3000"));
