#upon completion of frontend, move to install-dependencies and build
#cd frontend
#npm install
#npm run build

#rm -rf ../backend/app/static
#mkdir -p ../backend/app/static
#cp -r build/* ../backend/app/static/
lsof -ti:8000 | xargs kill -9 || true

cd Logs
rm log.txt
touch log.txt
cd ..

rm Backend/pages/data/goal.txt

Clear the graphData directory in _build_plan
BUILD_PLAN_GRAPH_DATA_DIR="Backend/pages/_build_plan/graphData"
if [ -d "$BUILD_PLAN_GRAPH_DATA_DIR" ]; then
  echo "Clearing graphData directory in _build_plan..."
  rm -rf "$BUILD_PLAN_GRAPH_DATA_DIR"/*
fi

# # Clear the graphData directory in _metric2
# METRIC2_GRAPH_DATA_DIR="Backend/pages/_metric2/graphData"
# if [ -d "$METRIC2_GRAPH_DATA_DIR" ]; then
#   echo "Clearing graphData directory in _metric2..."
#   rm -rf "$METRIC2_GRAPH_DATA_DIR"/*
# fi

cd Frontend
rm -rf build
npm run build
cd ..

source .iEXAM/bin/activate
python -m uvicorn Server.main:app --reload --host 127.0.0.1 --port 8000