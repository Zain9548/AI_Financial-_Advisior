from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import uuid

db = SQLAlchemy()

def generate_uuid():
    return str(uuid.uuid4())

class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.String(36), primary_key=True, default=generate_uuid)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    subscription_tier = db.Column(db.String(20), default='FREE') # FREE, PRO, FAMILY
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    language_pref = db.Column(db.String(10), default='en')
    
    records = db.relationship('FinancialRecord', backref='user', lazy=True)
    transactions = db.relationship('Transaction', backref='user', lazy=True)
    goals = db.relationship('FinancialGoal', backref='user', lazy=True)

class FinancialRecord(db.Model):
    __tablename__ = 'financial_records'
    id = db.Column(db.String(36), primary_key=True, default=generate_uuid)
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    month = db.Column(db.DateTime, default=datetime.utcnow)
    income = db.Column(db.Float, default=0.0)
    expenses = db.Column(db.Float, default=0.0)
    debt = db.Column(db.Float, default=0.0)
    risk_score = db.Column(db.Float, nullable=True)
    anomaly_flag = db.Column(db.Boolean, default=False)

class Transaction(db.Model):
    __tablename__ = 'transactions'
    id = db.Column(db.String(36), primary_key=True, default=generate_uuid)
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    category = db.Column(db.String(50))
    date = db.Column(db.DateTime, default=datetime.utcnow)
    description = db.Column(db.String(255))

class FinancialGoal(db.Model):
    __tablename__ = 'financial_goals'
    id = db.Column(db.String(36), primary_key=True, default=generate_uuid)
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    goal_name = db.Column(db.String(100), nullable=False)
    target_amount = db.Column(db.Float, nullable=False)
    current_amount = db.Column(db.Float, default=0.0)
    target_date = db.Column(db.DateTime, nullable=True)
