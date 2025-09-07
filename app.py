# app.py

from flask import Flask, request, jsonify, render_template
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from flask_login import LoginManager, UserMixin, login_user, login_required, logout_user, current_user
import os

# --- Configuration and Initialization ---
app = Flask(__name__)
app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'a_very_secret_key_that_should_be_changed')
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///college_erp.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'login'

# --- Database Models ---
class User(UserMixin, db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(128), nullable=False)
    role = db.Column(db.String(20), nullable=False)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

class Student(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    dob = db.Column(db.String(20), nullable=False)
    year = db.Column(db.String(20), nullable=False)
    major = db.Column(db.String(50), nullable=False)
    email = db.Column(db.String(100), unique=True, nullable=False)
    phone = db.Column(db.String(20), nullable=True)

class Attendance(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    date = db.Column(db.String(20), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    student_name = db.Column(db.String(100), nullable=False)
    status = db.Column(db.String(10), nullable=False) # 'Present' or 'Absent'

class Grade(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    student_name = db.Column(db.String(100), nullable=False)
    subject = db.Column(db.String(50), nullable=False)
    score = db.Column(db.Float, nullable=False)

class Fee(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student.id'), nullable=False)
    student_name = db.Column(db.String(100), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    date = db.Column(db.String(20), nullable=False)
    description = db.Column(db.String(200), nullable=True)

class Timetable(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    day = db.Column(db.String(20), nullable=False)
    start_time = db.Column(db.String(20), nullable=False)
    end_time = db.Column(db.String(20), nullable=False)
    professor = db.Column(db.String(100), nullable=False)

# --- User Loader for Flask-Login ---
@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

# --- Routes ---
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    role = data.get('role')

    user = User.query.filter_by(username=username, role=role).first()
    if user and user.check_password(password):
        login_user(user)
        return jsonify({'message': 'Login successful!', 'role': user.role}), 200
    else:
        return jsonify({'message': 'Invalid credentials'}), 401

@app.route('/logout')
@login_required
def logout():
    logout_user()
    return jsonify({'message': 'Logged out successfully'}), 200

# --- Student Routes ---
@app.route('/students', methods=['GET', 'POST'])
@login_required
def students_route():
    if request.method == 'POST':
        if current_user.role not in ['admin', 'professor']:
            return jsonify({'message': 'Permission denied'}), 403
        data = request.json
        new_student = Student(
            name=data['name'],
            dob=data['dob'],
            year=data['year'],
            major=data['major'],
            email=data['email'],
            phone=data['phone']
        )
        db.session.add(new_student)
        db.session.commit()
        return jsonify({'message': 'Student admitted successfully', 'id': new_student.id}), 201
    
    if request.method == 'GET':
        students = Student.query.all()
        students_list = [{
            'id': s.id,
            'name': s.name,
            'dob': s.dob,
            'year': s.year,
            'major': s.major,
            'email': s.email,
            'phone': s.phone
        } for s in students]
        return jsonify(students_list)

@app.route('/students/<int:id>', methods=['PUT', 'DELETE'])
@login_required
def student_route_by_id(id):
    if current_user.role != 'admin':
        return jsonify({'message': 'Permission denied'}), 403

    student = Student.query.get_or_404(id)

    if request.method == 'PUT':
        data = request.json
        student.name = data['name']
        student.dob = data['dob']
        student.year = data['year']
        student.major = data['major']
        student.email = data['email']
        student.phone = data['phone']
        db.session.commit()
        return jsonify({'message': 'Student updated successfully'}), 200

    if request.method == 'DELETE':
        db.session.delete(student)
        db.session.commit()
        return jsonify({'message': 'Student deleted successfully'}), 200

# --- Attendance Routes ---
@app.route('/attendance', methods=['GET', 'POST'])
@login_required
def attendance_route():
    if request.method == 'POST':
        if current_user.role not in ['admin', 'professor']:
            return jsonify({'message': 'Permission denied'}), 403
        records = request.json.get('records', [])
        for record in records:
            student = Student.query.get(record['student_id'])
            if student:
                new_record = Attendance(
                    date=record['date'],
                    student_id=record['student_id'],
                    student_name=student.name,
                    status=record['status']
                )
                db.session.add(new_record)
        db.session.commit()
        return jsonify({'message': 'Attendance recorded successfully'}), 201

    if request.method == 'GET':
        attendance = Attendance.query.order_by(Attendance.date.desc()).all()
        attendance_list = [{
            'id': a.id,
            'date': a.date,
            'student_id': a.student_id,
            'student_name': a.student_name,
            'status': a.status
        } for a in attendance]
        return jsonify(attendance_list)

# --- Grades Routes ---
@app.route('/grades', methods=['GET', 'POST'])
@login_required
def grades_route():
    if request.method == 'POST':
        if current_user.role not in ['admin', 'professor']:
            return jsonify({'message': 'Permission denied'}), 403
        data = request.json
        student = Student.query.get(data['student_id'])
        if not student:
            return jsonify({'message': 'Student not found'}), 404
        new_grade = Grade(
            student_id=data['student_id'],
            student_name=student.name,
            subject=data['subject'],
            score=data['score']
        )
        db.session.add(new_grade)
        db.session.commit()
        return jsonify({'message': 'Grade saved successfully'}), 201

    if request.method == 'GET':
        grades = Grade.query.all()
        grades_list = [{
            'id': g.id,
            'student_id': g.student_id,
            'student_name': g.student_name,
            'subject': g.subject,
            'score': g.score
        } for g in grades]
        return jsonify(grades_list)

# --- Fees Routes ---
@app.route('/fees', methods=['GET', 'POST'])
@login_required
def fees_route():
    if request.method == 'POST':
        if current_user.role != 'admin':
            return jsonify({'message': 'Permission denied'}), 403
        data = request.json
        student = Student.query.get(data['student_id'])
        if not student:
            return jsonify({'message': 'Student not found'}), 404
        new_fee = Fee(
            student_id=data['student_id'],
            student_name=student.name,
            amount=data['amount'],
            date=data['date'],
            description=data.get('description', '')
        )
        db.session.add(new_fee)
        db.session.commit()
        return jsonify({'message': 'Payment recorded successfully'}), 201

    if request.method == 'GET':
        fees = Fee.query.all()
        fees_list = [{
            'id': f.id,
            'student_id': f.student_id,
            'student_name': f.student_name,
            'amount': f.amount,
            'date': f.date,
            'description': f.description
        } for f in fees]
        return jsonify(fees_list)

# --- Timetable Routes ---
@app.route('/timetable', methods=['GET', 'POST'])
@login_required
def timetable_route():
    if request.method == 'POST':
        if current_user.role not in ['admin', 'professor']:
            return jsonify({'message': 'Permission denied'}), 403
        data = request.json
        new_course = Timetable(
            name=data['name'],
            day=data['day'],
            start_time=data['start_time'],
            end_time=data['end_time'],
            professor=data['professor']
        )
        db.session.add(new_course)
        db.session.commit()
        return jsonify({'message': 'Course added to timetable successfully'}), 201

    if request.method == 'GET':
        timetable_courses = Timetable.query.all()
        timetable_list = [{
            'id': t.id,
            'name': t.name,
            'day': t.day,
            'start_time': t.start_time,
            'end_time': t.end_time,
            'professor': t.professor
        } for t in timetable_courses]
        return jsonify(timetable_list)

@app.route('/timetable/<int:id>', methods=['DELETE'])
@login_required
def timetable_delete_route(id):
    if current_user.role != 'admin':
        return jsonify({'message': 'Permission denied'}), 403

    course = Timetable.query.get_or_404(id)
    db.session.delete(course)
    db.session.commit()
    return jsonify({'message': 'Course deleted successfully'}), 200

# --- Initial Setup ---
def create_initial_users():
    """Creates an initial admin user and other test users."""
    with app.app_context():
        # Using a new database filename to avoid conflicts and ensure a clean start
        if os.path.exists('college_erp.db'):
            os.remove('college_erp.db')
        
        db.create_all()

        if not User.query.filter_by(username='admin').first():
            print("Creating initial admin user...")
            admin = User(username='admin', role='admin')
            admin.set_password('adminpass')
            db.session.add(admin)
            db.session.commit()
            print("Admin user created: username='admin', password='adminpass'")
        
        # Add sample users for testing other roles
        if not User.query.filter_by(username='prof1').first():
            prof = User(username='prof1', role='professor')
            prof.set_password('profpass')
            db.session.add(prof)
            db.session.commit()
            print("Professor user created: username='prof1', password='profpass'")
            
        if not User.query.filter_by(username='student1').first():
            student = User(username='student1', role='student')
            student.set_password('studentpass')
            db.session.add(student)
            db.session.commit()
            print("Student user created: username='student1', password='studentpass'")
            
        if not User.query.filter_by(username='parent1').first():
            parent = User(username='parent1', role='parent')
            parent.set_password('parentpass')
            db.session.add(parent)
            db.session.commit()
            print("Parent user created: username='parent1', password='parentpass'")

if __name__ == '__main__':
    create_initial_users()
    app.run(debug=True)